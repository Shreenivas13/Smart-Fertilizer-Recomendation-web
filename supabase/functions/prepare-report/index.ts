import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { getAuthClients } from '../_shared/supabaseClients.ts';
import { isUuid } from '../_shared/validation.ts';

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return errorResponse('Method not allowed', 405);
  }

  try {
    const { userClient, serviceClient } = getAuthClients(req);
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return errorResponse('Unauthorized: valid session required.', 401);
    }

    const body = (await req.json()) as { recommendation_id?: string };
    if (!isUuid(body.recommendation_id)) {
      return errorResponse('Invalid recommendation_id UUID.', 422);
    }

    const { data: rec, error: recErr } = await serviceClient
      .from('recommendations')
      .select(
        `
        *,
        recommendation_items(*),
        soil_tests(
          *,
          farms(*),
          crops(*)
        )
      `,
      )
      .eq('id', body.recommendation_id)
      .single();

    if (recErr || !rec) {
      return errorResponse('Recommendation report not found.', 404);
    }

    // Verify owner or admin
    const { data: callerProfile } = await serviceClient
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    if (rec.farmer_id !== user.id && callerProfile?.role !== 'admin') {
      return errorResponse('Forbidden: report belongs to another user.', 403);
    }

    const { data: farmerProfile } = await serviceClient
      .from('profiles')
      .select('id, full_name, email, phone, village, district, state')
      .eq('id', rec.farmer_id)
      .single();

    await serviceClient.from('activity_logs').insert({
      actor_id: user.id,
      actor_role: callerProfile?.role === 'admin' ? 'admin' : 'farmer',
      action: 'report_prepared_for_pdf',
      entity_type: 'recommendation',
      entity_id: rec.id,
      details: { report_code: rec.report_code },
    });

    return jsonResponse({
      prepared_at: new Date().toISOString(),
      farmer: farmerProfile,
      recommendation: rec,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return errorResponse(message, 500);
  }
});
