import { getHome } from '../../lib/babyLog';
import { getSupabase } from '../../lib/supabase';
import HomeScreen from '../../components/HomeScreen';

export const dynamic = 'force-dynamic';

export default async function DashboardHome() {
  return <HomeScreen initialData={await getHome(getSupabase(), process.env.BABY_ID)} />;
}
