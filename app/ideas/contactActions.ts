"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/currentUser";
import { withReturnTo } from "@/lib/auth/returnTo";
import { readContactInput, validateContactDetails, validateContactMessage } from "@/lib/contact/contactRequests";
import { notifyTeam } from "@/lib/contact/notifyTeam";
import { isIdeaId } from "@/lib/ideas/ideas";
import { createClient } from "@/lib/supabase/server";

export type ContactFormState = {
  investorName?: string;
  investorNameError?: string;
  investorOrganisation?: string;
  investorOrganisationError?: string;
  message?: string;
  messageError?: string;
  formError?: string;
  sent?: boolean;
};

// IH-42 (story IH-15): saves an investor's request to contact an idea's team and emails the author.
// The "Contact the team" form (IH-41) posts idea_id (hidden) and message here with useActionState.
export async function requestContact(
  _state: ContactFormState,
  formData: FormData,
): Promise<ContactFormState> {
  const { idea_id, investor_name, investor_organisation, message } = readContactInput(formData);

  const user = await getCurrentUser();
  if (!user) {
    // IH-87: back to this idea after signing in.
    redirect(withReturnTo("/sign-in", isIdeaId(idea_id) ? `/ideas/${idea_id}` : null));
  }

  const detailErrors = validateContactDetails({ investor_name, investor_organisation });
  const messageError = validateContactMessage(message);
  if (detailErrors.investorNameError || detailErrors.investorOrganisationError || messageError) {
    return {
      investorName: investor_name,
      investorNameError: detailErrors.investorNameError,
      investorOrganisation: investor_organisation,
      investorOrganisationError: detailErrors.investorOrganisationError,
      message,
      messageError: messageError ?? undefined,
    };
  }
  if (!isIdeaId(idea_id)) {
    return {
      investorName: investor_name,
      investorOrganisation: investor_organisation,
      message,
      formError: "This idea isn’t there any more.",
    };
  }

  const supabase = await createClient();
  const { data: idea } = await supabase
    .from("ideas")
    .select("id, title, author_id")
    .eq("id", idea_id)
    .maybeSingle();
  if (!idea) {
    return {
      investorName: investor_name,
      investorOrganisation: investor_organisation,
      message,
      formError: "This idea isn’t there any more.",
    };
  }
  if (idea.author_id === user.id) {
    return {
      investorName: investor_name,
      investorOrganisation: investor_organisation,
      message,
      formError: "This is your own idea.",
    };
  }

  // One request per idea: after that, the investor continues in the reply thread. The database (011)
  // refuses a second one too; checking first gives a clear message instead of a generic error.
  const { data: earlier } = await supabase
    .from("contact_requests")
    .select("id")
    .eq("idea_id", idea_id)
    .eq("requester_id", user.id)
    .limit(1);
  if (earlier && earlier.length > 0) {
    return {
      investorName: investor_name,
      investorOrganisation: investor_organisation,
      message,
      formError: "You’ve already contacted this team. Reply in your conversation with them instead.",
    };
  }

  const { error } = await supabase.from("contact_requests").insert({
    idea_id,
    investor_name,
    investor_organisation,
    message,
  });
  if (error) {
    return {
      investorName: investor_name,
      investorOrganisation: investor_organisation,
      message,
      formError: "Your request couldn’t be sent. Try again in a moment.",
    };
  }

  const origin = (await headers()).get("origin") ?? "https://ideahub-upm.vercel.app";
  await notifyTeam({
    authorId: idea.author_id,
    ideaTitle: idea.title,
    ideaUrl: `${origin}/ideas/${idea.id}`,
    requesterEmail: user.email,
    investorName: investor_name,
    investorOrganisation: investor_organisation,
    message,
  });

  // Reload the page: the form makes way for the conversation and the "Team contacted" badge.
  refresh();
  return { sent: true };
}

// IH-97: the author opened the idea page that lists its requests, so they are read now.
// RLS (008) only lets the idea's author do this; for anyone else it changes nothing.
export async function markContactRequestsRead(ideaId: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;

  const supabase = await createClient();
  const { error } = await supabase
    .from("contact_requests")
    .update({ read_at: new Date().toISOString() })
    .eq("idea_id", ideaId)
    .is("read_at", null);

  // Refresh so the header badge drops the count. If saving failed, the badge stays
  // and the next visit tries again.
  if (!error) refresh();
}
