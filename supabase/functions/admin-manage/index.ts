import { corsHeaders, errorResponse, jsonResponse } from '../_shared/cors.ts';
import { getAuthClients } from '../_shared/supabaseClients.ts';

type ResourceType =
  | 'crops'
  | 'fertilizers'
  | 'crop_nutrient_requirements'
  | 'fertilizer_reference_data';

const ALLOWED_RESOURCES: ResourceType[] = [
  'crops',
  'fertilizers',
  'crop_nutrient_requirements',
  'fertilizer_reference_data',
];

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
      return errorResponse('Unauthorized.', 401);
    }

    // Strict DB role verification — never trust client metadata or body role fields
    const { data: profile, error: profError } = await serviceClient
      .from('profiles')
      .select('id, role')
      .eq('id', user.id)
      .single();

    if (profError || !profile || profile.role !== 'admin') {
      return errorResponse('Forbidden: Administrator privileges required.', 403);
    }

    const body = (await req.json()) as {
      resource?: ResourceType;
      operation?: 'create' | 'update' | 'delete';
      id?: string;
      payload?: Record<string, unknown>;
    };

    if (!body.resource || !ALLOWED_RESOURCES.includes(body.resource)) {
      return errorResponse('Invalid target resource.', 422);
    }
    if (!body.operation || !['create', 'update', 'delete'].includes(body.operation)) {
      return errorResponse('Invalid operation.', 422);
    }

    let result: unknown = null;

    if (body.operation === 'create') {
      if (!body.payload) return errorResponse('Missing payload for create.', 422);
      const { data, error } = await serviceClient
        .from(body.resource)
        .insert(body.payload)
        .select('*')
        .single();
      if (error) return errorResponse(error.message, 400);
      result = data;
    } else if (body.operation === 'update') {
      if (!body.id || !body.payload) {
        return errorResponse('Missing id or payload for update.', 422);
      }
      const { data, error } = await serviceClient
        .from(body.resource)
        .update(body.payload)
        .eq('id', body.id)
        .select('*')
        .single();
      if (error) return errorResponse(error.message, 400);
      result = data;
    } else if (body.operation === 'delete') {
      if (!body.id) return errorResponse('Missing id for delete.', 422);
      const { error } = await serviceClient.from(body.resource).delete().eq('id', body.id);
      if (error) return errorResponse(error.message, 400);
      result = { deleted: true, id: body.id };
    }

    await serviceClient.from('activity_logs').insert({
      actor_id: user.id,
      actor_role: 'admin',
      action: `admin_${body.operation}_${body.resource}`,
      entity_type: body.resource,
      entity_id: body.id ?? null,
      details: { operation: body.operation },
    });

    return jsonResponse({ success: true, data: result });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    return errorResponse(message, 500);
  }
});
