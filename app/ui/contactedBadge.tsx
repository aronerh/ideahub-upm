import { formatIdeaDate } from "@/lib/ideas/ideas";

// Shown to an investor on the ideas they have already contacted: on the list, and with the date of
// their latest request on the idea's page. Outlined, so it reads apart from the filled "UPM student" badge.
export function ContactedBadge({ sentAt }: { sentAt?: string }) {
  return (
    <span className="inline-flex flex-none items-center gap-1 rounded-full border border-accent/40 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-accent">
      <svg
        viewBox="0 0 12 12"
        aria-hidden="true"
        className="size-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2.5 6.25L5 8.75L9.5 3.75" />
      </svg>
      Team contacted
      {sentAt && (
        <>
          {" · "}
          <time dateTime={sentAt}>{formatIdeaDate(sentAt)}</time>
        </>
      )}
    </span>
  );
}
