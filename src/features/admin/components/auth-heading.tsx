export function AuthHeading({
  title,
  intro,
}: {
  title: string;
  intro?: string;
}) {
  return (
    <div className="grid gap-2">
      <h1 className="font-display text-2xl font-semibold text-forest">
        {title}
      </h1>
      {intro && <p className="text-muted">{intro}</p>}
    </div>
  );
}
