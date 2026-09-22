type CommunityCardProps = {
  emoji: string;
  name: string;
  members: string;
  location: string;
};

export default function CommunityCard({
  emoji,
  name,
  members,
  location,
}: CommunityCardProps) {
  return (
    <div className="rounded-2xl border bg-white p-6 transition hover:-translate-y-1 hover:shadow-lg">
      <div className="mb-4 text-4xl">{emoji}</div>

      <h3 className="text-xl font-semibold">{name}</h3>

      <p className="mt-2 text-sm text-gray-500">
        {members}
      </p>

      <p className="mt-1 text-sm text-gray-400">
        {location}
      </p>
    </div>
  );
}