import { RoomLobby } from '@/components/RoomLobby';

export const dynamic = 'force-dynamic';

export default async function RoomPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <RoomLobby slug={slug} />;
}
