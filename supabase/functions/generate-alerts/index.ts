import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    // Authentication check - require valid JWT token
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Missing or invalid authorization header' }), 
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!
    
    // Create client with user's auth context for validation
    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    })
    
    // Validate the JWT token and verify the user still exists
    const token = authHeader.replace('Bearer ', '')
    const { data: userData, error: userError } = await authClient.auth.getUser(token)

    if (userError || !userData?.user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const userId = userData.user.id
    console.log(`Alert generation requested by user: ${userId}`)
    
    // Use service role key for data operations (user is authenticated)
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    const today = new Date()
    const thirtyDaysFromNow = new Date(today)
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30)

    const alerts: Array<{
      alert_type: string
      title: string
      message: string
      related_contract_id?: string
      related_payment_id?: string
      related_unit_id?: string
    }> = []

    // Fetch system currency
    const { data: currencySetting } = await supabase
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', 'currency')
      .single()
    
    const currencyCode = currencySetting?.setting_value || 'OMR'
    const currencyLabels: Record<string, string> = {
      OMR: "ريال عماني",
      SAR: "ريال سعودي",
      AED: "درهم",
      KWD: "دينار كويتي",
      BHD: "دينار بحريني",
      QAR: "ريال قطري",
      USD: "دولار",
    };
    const currencyLabel = currencyLabels[currencyCode] || currencyCode;

    // Check for expiring contracts (within 30 days)
    const { data: expiringContracts, error: contractsError } = await supabase
      .from('contracts')
      .select(`
        id,
        end_date,
        is_active,
        tenant:tenants(full_name),
        unit:units(unit_number, building:buildings(name))
      `)
      .eq('is_active', true)
      .lte('end_date', thirtyDaysFromNow.toISOString().split('T')[0])
      .gte('end_date', today.toISOString().split('T')[0])

    if (contractsError) {
      console.error('Error fetching expiring contracts:', contractsError)
    } else if (expiringContracts) {
      for (const contract of expiringContracts) {
        // Check if alert already exists
        const { data: existingAlert } = await supabase
          .from('alerts')
          .select('id')
          .eq('related_contract_id', contract.id)
          .eq('alert_type', 'contract_expiring')
          .eq('is_dismissed', false)
          .single()

        if (!existingAlert) {
          const daysRemaining = Math.ceil(
            (new Date(contract.end_date).getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
          )
          
          const tenantName = (contract.tenant as any)?.full_name || 'غير معروف'
          const unitNumber = (contract.unit as any)?.unit_number || ''
          const buildingName = (contract.unit as any)?.building?.name || ''

          alerts.push({
            alert_type: 'contract_expiring',
            title: `عقد ينتهي خلال ${daysRemaining} يوم`,
            message: `عقد المستأجر ${tenantName} للوحدة ${unitNumber} في ${buildingName} سينتهي بتاريخ ${contract.end_date}`,
            related_contract_id: contract.id,
            related_unit_id: (contract.unit as any)?.id,
          })
        }
      }
    }

    // Check for expired contracts
    const { data: expiredContracts, error: expiredError } = await supabase
      .from('contracts')
      .select(`
        id,
        end_date,
        is_active,
        tenant:tenants(full_name),
        unit:units(id, unit_number, building:buildings(name))
      `)
      .eq('is_active', true)
      .lt('end_date', today.toISOString().split('T')[0])

    if (expiredError) {
      console.error('Error fetching expired contracts:', expiredError)
    } else if (expiredContracts) {
      for (const contract of expiredContracts) {
        const { data: existingAlert } = await supabase
          .from('alerts')
          .select('id')
          .eq('related_contract_id', contract.id)
          .eq('alert_type', 'contract_expired')
          .eq('is_dismissed', false)
          .single()

        if (!existingAlert) {
          const tenantName = (contract.tenant as any)?.full_name || 'غير معروف'
          const unitNumber = (contract.unit as any)?.unit_number || ''
          const buildingName = (contract.unit as any)?.building?.name || ''

          alerts.push({
            alert_type: 'contract_expired',
            title: 'عقد منتهي',
            message: `عقد المستأجر ${tenantName} للوحدة ${unitNumber} في ${buildingName} انتهى بتاريخ ${contract.end_date}`,
            related_contract_id: contract.id,
            related_unit_id: (contract.unit as any)?.id,
          })
        }
      }
    }

    // Check for overdue payments
    const { data: overduePayments, error: paymentsError } = await supabase
      .from('payments')
      .select(`
        id,
        due_date,
        amount,
        for_month,
        contract:contracts(
          id,
          tenant:tenants(full_name),
          unit:units(id, unit_number, building:buildings(name))
        )
      `)
      .eq('status', 'pending')
      .lt('due_date', today.toISOString().split('T')[0])

    if (paymentsError) {
      console.error('Error fetching overdue payments:', paymentsError)
    } else if (overduePayments) {
      for (const payment of overduePayments) {
        const { data: existingAlert } = await supabase
          .from('alerts')
          .select('id')
          .eq('related_payment_id', payment.id)
          .eq('alert_type', 'payment_overdue')
          .eq('is_dismissed', false)
          .single()

        if (!existingAlert) {
          const daysOverdue = Math.ceil(
            (today.getTime() - new Date(payment.due_date).getTime()) / (1000 * 60 * 60 * 24)
          )
          
          const contract = payment.contract as any
          const tenantName = contract?.tenant?.full_name || 'غير معروف'
          const unitNumber = contract?.unit?.unit_number || ''
          const buildingName = contract?.unit?.building?.name || ''

          alerts.push({
            alert_type: 'payment_overdue',
            title: `دفعة متأخرة ${daysOverdue} يوم`,
            message: `دفعة بقيمة ${payment.amount} ${currencyLabel} للمستأجر ${tenantName} (${unitNumber} - ${buildingName}) متأخرة منذ ${payment.due_date}`,
            related_payment_id: payment.id,
            related_contract_id: contract?.id,
            related_unit_id: contract?.unit?.id,
          })

          // Update payment status to overdue
          await supabase
            .from('payments')
            .update({ status: 'overdue' })
            .eq('id', payment.id)
        }
      }
    }

    // Insert all new alerts
    if (alerts.length > 0) {
      const { error: insertError } = await supabase
        .from('alerts')
        .insert(alerts)

      if (insertError) {
        console.error('Error inserting alerts:', insertError)
        throw insertError
      }
    }

    console.log(`Generated ${alerts.length} new alerts`)

    return new Response(
      JSON.stringify({ 
        success: true, 
        alertsGenerated: alerts.length,
        details: alerts.map(a => ({ type: a.alert_type, title: a.title }))
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    )

  } catch (error: unknown) {
    // Log full error details server-side for debugging
    console.error('Error in generate-alerts function:', error)
    // Return generic message to client to avoid leaking internal details
    return new Response(
      JSON.stringify({ error: 'Failed to generate alerts. Please try again or contact support.' }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      }
    )
  }
})
