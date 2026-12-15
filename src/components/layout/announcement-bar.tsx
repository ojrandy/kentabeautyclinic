/**
 * The owner's one-line notice, such as holiday hours, above the header. It
 * scrolls away with the page, so the sticky header and the showroom keep
 * their places.
 */
export function AnnouncementBar({ text }: { text: string }) {
  return (
    <aside
      data-announcement
      data-surface="dark"
      className="bg-forest px-4 py-2 text-center text-sm font-semibold text-paper sm:px-6"
    >
      <p className="mx-auto max-w-3xl">{text}</p>
    </aside>
  );
}
