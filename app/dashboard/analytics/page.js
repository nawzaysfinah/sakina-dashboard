import ReportsScreen from '../../../components/ReportsScreen';
import { getReport } from '../../../lib/babyLog';
import { getSupabase } from '../../../lib/supabase';

export const dynamic = 'force-dynamic';

const DAYS = 60; // the longest range plus the same again to compare against

export default async function Reports() {
  return <ReportsScreen {...await getReport(getSupabase(), process.env.BABY_ID, DAYS)} />;
}
