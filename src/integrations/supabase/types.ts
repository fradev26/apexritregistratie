export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_activity_log: {
        Row: {
          action: string
          admin_user_id: string
          created_at: string
          details: Json | null
          entity_id: string | null
          entity_type: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
        }
        Update: {
          action?: string
          admin_user_id?: string
          created_at?: string
          details?: Json | null
          entity_id?: string | null
          entity_type?: string | null
          id?: string
        }
        Relationships: []
      }
      api_setup_requests: {
        Row: {
          admin_notes: string | null
          assigned_admin_id: string | null
          company_id: string
          completed_at: string | null
          contact_phone: string | null
          created_at: string
          id: string
          preferred_contact_method: Database["public"]["Enums"]["contact_method"]
          reason: string | null
          requested_by: string
          status: Database["public"]["Enums"]["api_help_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          assigned_admin_id?: string | null
          company_id: string
          completed_at?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          preferred_contact_method?: Database["public"]["Enums"]["contact_method"]
          reason?: string | null
          requested_by: string
          status?: Database["public"]["Enums"]["api_help_status"]
          updated_at?: string
        }
        Update: {
          admin_notes?: string | null
          assigned_admin_id?: string | null
          company_id?: string
          completed_at?: string | null
          contact_phone?: string | null
          created_at?: string
          id?: string
          preferred_contact_method?: Database["public"]["Enums"]["contact_method"]
          reason?: string | null
          requested_by?: string
          status?: Database["public"]["Enums"]["api_help_status"]
          updated_at?: string
        }
        Relationships: []
      }
      assignments: {
        Row: {
          created_at: string
          driver_id: string
          end_date: string | null
          id: string
          is_active: boolean
          start_date: string
          updated_at: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          driver_id: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          start_date?: string
          updated_at?: string
          vehicle_id: string
        }
        Update: {
          created_at?: string
          driver_id?: string
          end_date?: string | null
          id?: string
          is_active?: boolean
          start_date?: string
          updated_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assignments_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assignments_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      billit_api_calls: {
        Row: {
          company_id: string | null
          created_at: string
          endpoint: string
          error_codes: string[] | null
          id: string
          manual_invoice_id: string | null
          request_payload: Json | null
          response_body: Json | null
          response_status: number | null
          stripe_invoice_id: string | null
          success: boolean
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          endpoint: string
          error_codes?: string[] | null
          id?: string
          manual_invoice_id?: string | null
          request_payload?: Json | null
          response_body?: Json | null
          response_status?: number | null
          stripe_invoice_id?: string | null
          success?: boolean
        }
        Update: {
          company_id?: string | null
          created_at?: string
          endpoint?: string
          error_codes?: string[] | null
          id?: string
          manual_invoice_id?: string | null
          request_payload?: Json | null
          response_body?: Json | null
          response_status?: number | null
          stripe_invoice_id?: string | null
          success?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "billit_api_calls_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billit_api_calls_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "billit_api_calls_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "billit_api_calls_manual_invoice_id_fkey"
            columns: ["manual_invoice_id"]
            isOneToOne: false
            referencedRelation: "manual_invoices"
            referencedColumns: ["id"]
          },
        ]
      }
      call_block_sessions: {
        Row: {
          call_results: NonNullable<Json>
          created_at: string
          created_by: string
          current_index: number
          id: string
          lead_ids: string[]
          prep_notes: NonNullable<Json>
          scheduled_date: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          call_results?: NonNullable<Json>
          created_at?: string
          created_by: string
          current_index?: number
          id?: string
          lead_ids?: string[]
          prep_notes?: NonNullable<Json>
          scheduled_date?: string
          status?: string
          updated_at?: string
        }
        Update: {
          call_results?: NonNullable<Json>
          created_at?: string
          created_by?: string
          current_index?: number
          id?: string
          lead_ids?: string[]
          prep_notes?: NonNullable<Json>
          scheduled_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      cancellation_reasons: {
        Row: {
          accepted_offer_type: string | null
          cancelled_at: string | null
          comment: string | null
          company_id: string
          contact_consent: boolean
          created_at: string
          id: string
          offer_accepted: boolean
          offer_shown: string | null
          reason_code: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accepted_offer_type?: string | null
          cancelled_at?: string | null
          comment?: string | null
          company_id: string
          contact_consent?: boolean
          created_at?: string
          id?: string
          offer_accepted?: boolean
          offer_shown?: string | null
          reason_code: string
          user_id?: string | null
        }
        Update: {
          accepted_offer_type?: string | null
          cancelled_at?: string | null
          comment?: string | null
          company_id?: string
          contact_consent?: boolean
          created_at?: string
          id?: string
          offer_accepted?: boolean
          offer_shown?: string | null
          reason_code?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cancellation_reasons_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cancellation_reasons_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cancellation_reasons_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      chat_leads: {
        Row: {
          conversation_summary: string | null
          created_at: string
          email: string | null
          id: string
          language: string | null
          messages: Json | null
          name: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conversation_summary?: string | null
          created_at?: string
          email?: string | null
          id?: string
          language?: string | null
          messages?: Json | null
          name?: string | null
          updated_at?: string
        }
        Update: {
          conversation_summary?: string | null
          created_at?: string
          email?: string | null
          id?: string
          language?: string | null
          messages?: Json | null
          name?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          company_id: string
          content: string
          created_at: string
          id: string
          role: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          content: string
          created_at?: string
          id?: string
          role: string
        }
        Update: {
          company_id?: string
          content?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      chiron_api_calls: {
        Row: {
          company_id: string | null
          created_at: string
          direction: string
          environment: string | null
          error_codes: string[] | null
          http_status: number | null
          id: string
          pii_masked_at: string | null
          request_payload: Json | null
          response_body: Json | null
          ritnummer: string | null
          success: boolean
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          direction: string
          environment?: string | null
          error_codes?: string[] | null
          http_status?: number | null
          id?: string
          pii_masked_at?: string | null
          request_payload?: Json | null
          response_body?: Json | null
          ritnummer?: string | null
          success?: boolean
        }
        Update: {
          company_id?: string | null
          created_at?: string
          direction?: string
          environment?: string | null
          error_codes?: string[] | null
          http_status?: number | null
          id?: string
          pii_masked_at?: string | null
          request_payload?: Json | null
          response_body?: Json | null
          ritnummer?: string | null
          success?: boolean
        }
        Relationships: []
      }
      chiron_notifications: {
        Row: {
          batch_key: string
          company_id: string
          created_at: string
          id: string
          item_key: string
          kind: string
          recipients: string[]
        }
        ComputedFields: never
        Insert: {
          batch_key: string
          company_id: string
          created_at?: string
          id?: string
          item_key: string
          kind: string
          recipients?: string[]
        }
        Update: {
          batch_key?: string
          company_id?: string
          created_at?: string
          id?: string
          item_key?: string
          kind?: string
          recipients?: string[]
        }
        Relationships: []
      }
      chiron_outbox: {
        Row: {
          attempts: number
          broncreatiedatum: string
          company_id: string
          correction_log: NonNullable<Json>
          created_at: string
          environment: string
          escalated_at: string | null
          id: string
          last_error_codes: string[] | null
          last_error_message: string | null
          last_http_status: number | null
          last_response: Json | null
          locked_at: string | null
          message_type: string
          next_attempt_at: string
          payload: NonNullable<Json>
          pii_masked_at: string | null
          request_body: string | null
          ride_id: string | null
          ritnummer: string
          sent_at: string | null
          state: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          broncreatiedatum: string
          company_id: string
          correction_log?: NonNullable<Json>
          created_at?: string
          environment?: string
          escalated_at?: string | null
          id?: string
          last_error_codes?: string[] | null
          last_error_message?: string | null
          last_http_status?: number | null
          last_response?: Json | null
          locked_at?: string | null
          message_type: string
          next_attempt_at?: string
          payload?: NonNullable<Json>
          pii_masked_at?: string | null
          request_body?: string | null
          ride_id?: string | null
          ritnummer: string
          sent_at?: string | null
          state?: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          broncreatiedatum?: string
          company_id?: string
          correction_log?: NonNullable<Json>
          created_at?: string
          environment?: string
          escalated_at?: string | null
          id?: string
          last_error_codes?: string[] | null
          last_error_message?: string | null
          last_http_status?: number | null
          last_response?: Json | null
          locked_at?: string | null
          message_type?: string
          next_attempt_at?: string
          payload?: NonNullable<Json>
          pii_masked_at?: string | null
          request_body?: string | null
          ride_id?: string | null
          ritnummer?: string
          sent_at?: string | null
          state?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chiron_outbox_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chiron_outbox_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chiron_outbox_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "chiron_outbox_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "ride_chiron_status"
            referencedColumns: ["ride_id"]
          },
          {
            foreignKeyName: "chiron_outbox_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "rides"
            referencedColumns: ["id"]
          },
        ]
      }
      chiron_retention_runs: {
        Row: {
          api_calls_masked: number
          cutoff: string
          id: string
          outbox_masked: number
          ran_at: string
          retention_months: number
        }
        ComputedFields: never
        Insert: {
          api_calls_masked?: number
          cutoff: string
          id?: string
          outbox_masked?: number
          ran_at?: string
          retention_months: number
        }
        Update: {
          api_calls_masked?: number
          cutoff?: string
          id?: string
          outbox_masked?: number
          ran_at?: string
          retention_months?: number
        }
        Relationships: []
      }
      chiron_test_ride_archive: {
        Row: {
          aankomst_payload: Json | null
          aankomst_sent_at: string | null
          archived_at: string
          company_id: string
          dropoff_address: string | null
          id: string
          pickup_address: string | null
          ritnummer: string
          vertrek_payload: Json | null
          vertrek_sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          aankomst_payload?: Json | null
          aankomst_sent_at?: string | null
          archived_at?: string
          company_id: string
          dropoff_address?: string | null
          id?: string
          pickup_address?: string | null
          ritnummer: string
          vertrek_payload?: Json | null
          vertrek_sent_at?: string | null
        }
        Update: {
          aankomst_payload?: Json | null
          aankomst_sent_at?: string | null
          archived_at?: string
          company_id?: string
          dropoff_address?: string | null
          id?: string
          pickup_address?: string | null
          ritnummer?: string
          vertrek_payload?: Json | null
          vertrek_sent_at?: string | null
        }
        Relationships: []
      }
      chiron_test_rides: {
        Row: {
          chiron_response: Json | null
          company_id: string
          created_at: string
          error_codes: string[] | null
          error_message: string | null
          id: string
          request_payload: Json | null
          ritnummer: string
          sent_at: string
          status: string
          success: boolean
        }
        ComputedFields: never
        Insert: {
          chiron_response?: Json | null
          company_id: string
          created_at?: string
          error_codes?: string[] | null
          error_message?: string | null
          id?: string
          request_payload?: Json | null
          ritnummer: string
          sent_at?: string
          status: string
          success?: boolean
        }
        Update: {
          chiron_response?: Json | null
          company_id?: string
          created_at?: string
          error_codes?: string[] | null
          error_message?: string | null
          id?: string
          request_payload?: Json | null
          ritnummer?: string
          sent_at?: string
          status?: string
          success?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "chiron_test_rides_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chiron_test_rides_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chiron_test_rides_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      client_error_logs: {
        Row: {
          admin_notes: string | null
          company_id: string | null
          component_stack: string | null
          created_at: string
          error_message: string
          error_stack: string | null
          id: string
          page_url: string | null
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          user_agent: string | null
          user_id: string | null
          user_role: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          company_id?: string | null
          component_stack?: string | null
          created_at?: string
          error_message: string
          error_stack?: string | null
          id?: string
          page_url?: string | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          user_agent?: string | null
          user_id?: string | null
          user_role?: string | null
        }
        Update: {
          admin_notes?: string | null
          company_id?: string | null
          component_stack?: string | null
          created_at?: string
          error_message?: string
          error_stack?: string | null
          id?: string
          page_url?: string | null
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          user_agent?: string | null
          user_id?: string | null
          user_role?: string | null
        }
        Relationships: []
      }
      companies: {
        Row: {
          activation_attempted_at: string | null
          admin_notes: string | null
          admin_verification_status: string | null
          api_health: string
          assignments_setup_complete: boolean | null
          billing_activated_at: string | null
          billing_address_line1: string | null
          billing_address_line2: string | null
          billing_block_after: string | null
          billing_blocker_reason: string | null
          billing_city: string | null
          billing_country: string | null
          billing_cycle: string | null
          billing_email: string | null
          billing_exempt: boolean
          billing_grace_started_at: string | null
          billing_mrr: number | null
          billing_notice_sent_at: string | null
          billing_plan_name: string | null
          billing_postal_code: string | null
          billing_price_per_unit: number | null
          billing_vehicle_count: number | null
          booking_brand_color: string | null
          booking_enabled: boolean
          booking_logo_url: string | null
          booking_slug: string | null
          btw_number: string | null
          cancel_at_period_end: boolean
          complaint_authority: string | null
          complaint_intermediary: string | null
          complaint_phone: string | null
          contact_email: string
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          current_period_end: string | null
          default_payment_method: string
          drivers_setup_complete: boolean | null
          estimated_vehicles: number | null
          exploitatievergunning_nummer: string | null
          id: string
          is_demo: boolean
          is_internal: boolean | null
          kbo_number: string
          last_api_alert_level: number
          last_api_alert_sent_at: string | null
          last_stripe_sync_at: string | null
          licensing_municipality: string | null
          licensing_municipality_phone: string | null
          lifecycle_state: Database["public"]["Enums"]["company_lifecycle_state"]
          manual_ends_at: string | null
          manual_granted_by: string | null
          manual_plan_id: string | null
          manual_reason: string | null
          manual_starts_at: string | null
          manual_status: string | null
          manual_vehicle_count: number | null
          name: string
          onboarding_completed_at: string | null
          onboarding_reminder_sent_at: string | null
          onboarding_step: number | null
          payment_status: string | null
          peppol_participant_id: string | null
          permit_documents_submitted_at: string | null
          plan_selected_at: string | null
          reminder_last_sent_at: string | null
          reminder_stage: number
          requires_payment_method: boolean
          selected_plan_id: string | null
          sepa_mandate_ref_counter: number
          sepa_mandate_ref_prefix: string | null
          signup_at: string | null
          signup_campaign: string | null
          signup_gclid: string | null
          signup_medium: string | null
          signup_source: string | null
          status: Database["public"]["Enums"]["entity_status"]
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          subscription_source: string
          subscription_status: string | null
          tour_dismissed: boolean | null
          trial_ends_at: string | null
          updated_at: string
          vat_number: string | null
          vat_rate_passenger: number
          vat_valid: boolean | null
          vat_validated_at: string | null
          vehicles_setup_complete: boolean | null
        }
        ComputedFields: never
        Insert: {
          activation_attempted_at?: string | null
          admin_notes?: string | null
          admin_verification_status?: string | null
          api_health?: string
          assignments_setup_complete?: boolean | null
          billing_activated_at?: string | null
          billing_address_line1?: string | null
          billing_address_line2?: string | null
          billing_block_after?: string | null
          billing_blocker_reason?: string | null
          billing_city?: string | null
          billing_country?: string | null
          billing_cycle?: string | null
          billing_email?: string | null
          billing_exempt?: boolean
          billing_grace_started_at?: string | null
          billing_mrr?: number | null
          billing_notice_sent_at?: string | null
          billing_plan_name?: string | null
          billing_postal_code?: string | null
          billing_price_per_unit?: number | null
          billing_vehicle_count?: number | null
          booking_brand_color?: string | null
          booking_enabled?: boolean
          booking_logo_url?: string | null
          booking_slug?: string | null
          btw_number?: string | null
          cancel_at_period_end?: boolean
          complaint_authority?: string | null
          complaint_intermediary?: string | null
          complaint_phone?: string | null
          contact_email: string
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          current_period_end?: string | null
          default_payment_method?: string
          drivers_setup_complete?: boolean | null
          estimated_vehicles?: number | null
          exploitatievergunning_nummer?: string | null
          id?: string
          is_demo?: boolean
          is_internal?: boolean | null
          kbo_number: string
          last_api_alert_level?: number
          last_api_alert_sent_at?: string | null
          last_stripe_sync_at?: string | null
          licensing_municipality?: string | null
          licensing_municipality_phone?: string | null
          lifecycle_state?: Database["public"]["Enums"]["company_lifecycle_state"]
          manual_ends_at?: string | null
          manual_granted_by?: string | null
          manual_plan_id?: string | null
          manual_reason?: string | null
          manual_starts_at?: string | null
          manual_status?: string | null
          manual_vehicle_count?: number | null
          name: string
          onboarding_completed_at?: string | null
          onboarding_reminder_sent_at?: string | null
          onboarding_step?: number | null
          payment_status?: string | null
          peppol_participant_id?: string | null
          permit_documents_submitted_at?: string | null
          plan_selected_at?: string | null
          reminder_last_sent_at?: string | null
          reminder_stage?: number
          requires_payment_method?: boolean
          selected_plan_id?: string | null
          sepa_mandate_ref_counter?: number
          sepa_mandate_ref_prefix?: string | null
          signup_at?: string | null
          signup_campaign?: string | null
          signup_gclid?: string | null
          signup_medium?: string | null
          signup_source?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_source?: string
          subscription_status?: string | null
          tour_dismissed?: boolean | null
          trial_ends_at?: string | null
          updated_at?: string
          vat_number?: string | null
          vat_rate_passenger?: number
          vat_valid?: boolean | null
          vat_validated_at?: string | null
          vehicles_setup_complete?: boolean | null
        }
        Update: {
          activation_attempted_at?: string | null
          admin_notes?: string | null
          admin_verification_status?: string | null
          api_health?: string
          assignments_setup_complete?: boolean | null
          billing_activated_at?: string | null
          billing_address_line1?: string | null
          billing_address_line2?: string | null
          billing_block_after?: string | null
          billing_blocker_reason?: string | null
          billing_city?: string | null
          billing_country?: string | null
          billing_cycle?: string | null
          billing_email?: string | null
          billing_exempt?: boolean
          billing_grace_started_at?: string | null
          billing_mrr?: number | null
          billing_notice_sent_at?: string | null
          billing_plan_name?: string | null
          billing_postal_code?: string | null
          billing_price_per_unit?: number | null
          billing_vehicle_count?: number | null
          booking_brand_color?: string | null
          booking_enabled?: boolean
          booking_logo_url?: string | null
          booking_slug?: string | null
          btw_number?: string | null
          cancel_at_period_end?: boolean
          complaint_authority?: string | null
          complaint_intermediary?: string | null
          complaint_phone?: string | null
          contact_email?: string
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          current_period_end?: string | null
          default_payment_method?: string
          drivers_setup_complete?: boolean | null
          estimated_vehicles?: number | null
          exploitatievergunning_nummer?: string | null
          id?: string
          is_demo?: boolean
          is_internal?: boolean | null
          kbo_number?: string
          last_api_alert_level?: number
          last_api_alert_sent_at?: string | null
          last_stripe_sync_at?: string | null
          licensing_municipality?: string | null
          licensing_municipality_phone?: string | null
          lifecycle_state?: Database["public"]["Enums"]["company_lifecycle_state"]
          manual_ends_at?: string | null
          manual_granted_by?: string | null
          manual_plan_id?: string | null
          manual_reason?: string | null
          manual_starts_at?: string | null
          manual_status?: string | null
          manual_vehicle_count?: number | null
          name?: string
          onboarding_completed_at?: string | null
          onboarding_reminder_sent_at?: string | null
          onboarding_step?: number | null
          payment_status?: string | null
          peppol_participant_id?: string | null
          permit_documents_submitted_at?: string | null
          plan_selected_at?: string | null
          reminder_last_sent_at?: string | null
          reminder_stage?: number
          requires_payment_method?: boolean
          selected_plan_id?: string | null
          sepa_mandate_ref_counter?: number
          sepa_mandate_ref_prefix?: string | null
          signup_at?: string | null
          signup_campaign?: string | null
          signup_gclid?: string | null
          signup_medium?: string | null
          signup_source?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          subscription_source?: string
          subscription_status?: string | null
          tour_dismissed?: boolean | null
          trial_ends_at?: string | null
          updated_at?: string
          vat_number?: string | null
          vat_rate_passenger?: number
          vat_valid?: boolean | null
          vat_validated_at?: string | null
          vehicles_setup_complete?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "companies_manual_plan_id_fkey"
            columns: ["manual_plan_id"]
            isOneToOne: false
            referencedRelation: "pricing_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "companies_selected_plan_id_fkey"
            columns: ["selected_plan_id"]
            isOneToOne: false
            referencedRelation: "pricing_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      company_api_credentials: {
        Row: {
          api_key: string | null
          auth_method: string
          client_id: string | null
          client_secret: string | null
          company_id: string
          created_at: string
          display_name: string | null
          environment: Database["public"]["Enums"]["api_environment"]
          id: string
          is_active: boolean
          jwt_kid: string | null
          jwt_private_key: string | null
          provider: Database["public"]["Enums"]["api_provider"]
          test_phase_completed_at: string | null
          updated_at: string
          webhook_url: string | null
        }
        ComputedFields: never
        Insert: {
          api_key?: string | null
          auth_method?: string
          client_id?: string | null
          client_secret?: string | null
          company_id: string
          created_at?: string
          display_name?: string | null
          environment?: Database["public"]["Enums"]["api_environment"]
          id?: string
          is_active?: boolean
          jwt_kid?: string | null
          jwt_private_key?: string | null
          provider: Database["public"]["Enums"]["api_provider"]
          test_phase_completed_at?: string | null
          updated_at?: string
          webhook_url?: string | null
        }
        Update: {
          api_key?: string | null
          auth_method?: string
          client_id?: string | null
          client_secret?: string | null
          company_id?: string
          created_at?: string
          display_name?: string | null
          environment?: Database["public"]["Enums"]["api_environment"]
          id?: string
          is_active?: boolean
          jwt_kid?: string | null
          jwt_private_key?: string | null
          provider?: Database["public"]["Enums"]["api_provider"]
          test_phase_completed_at?: string | null
          updated_at?: string
          webhook_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_api_credentials_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_api_credentials_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_api_credentials_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      company_billing_details: {
        Row: {
          address_line1: string
          address_line2: string | null
          billing_email: string | null
          city: string
          company_id: string
          company_name: string | null
          contact_name: string | null
          country: string
          created_at: string
          peppol_endpoint_id: string | null
          peppol_id: string | null
          peppol_scheme_id: string | null
          postal_code: string
          stripe_customer_id: string | null
          synced_to_stripe_at: string | null
          updated_at: string
          vat_number: string | null
        }
        ComputedFields: never
        Insert: {
          address_line1: string
          address_line2?: string | null
          billing_email?: string | null
          city: string
          company_id: string
          company_name?: string | null
          contact_name?: string | null
          country?: string
          created_at?: string
          peppol_endpoint_id?: string | null
          peppol_id?: string | null
          peppol_scheme_id?: string | null
          postal_code: string
          stripe_customer_id?: string | null
          synced_to_stripe_at?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Update: {
          address_line1?: string
          address_line2?: string | null
          billing_email?: string | null
          city?: string
          company_id?: string
          company_name?: string | null
          contact_name?: string | null
          country?: string
          created_at?: string
          peppol_endpoint_id?: string | null
          peppol_id?: string | null
          peppol_scheme_id?: string | null
          postal_code?: string
          stripe_customer_id?: string | null
          synced_to_stripe_at?: string | null
          updated_at?: string
          vat_number?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_billing_details_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_billing_details_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_billing_details_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      company_documents: {
        Row: {
          admin_feedback: string | null
          company_id: string
          created_at: string
          document_type: Database["public"]["Enums"]["company_document_type"]
          expiry_date: string | null
          file_url: string
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["entity_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_feedback?: string | null
          company_id: string
          created_at?: string
          document_type: Database["public"]["Enums"]["company_document_type"]
          expiry_date?: string | null
          file_url: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
        }
        Update: {
          admin_feedback?: string | null
          company_id?: string
          created_at?: string
          document_type?: Database["public"]["Enums"]["company_document_type"]
          expiry_date?: string | null
          file_url?: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      company_pricing_config: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_active: boolean
          min_price_eur: number
          price_per_km: number
          price_per_min: number
          start_fee_eur: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_active?: boolean
          min_price_eur?: number
          price_per_km?: number
          price_per_min?: number
          start_fee_eur?: number
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_active?: boolean
          min_price_eur?: number
          price_per_km?: number
          price_per_min?: number
          start_fee_eur?: number
          updated_at?: string
        }
        Relationships: []
      }
      company_registrations: {
        Row: {
          btw_number: string | null
          company_name: string
          contact_email: string
          contact_name: string
          contact_phone: string | null
          created_at: string
          id: string
          kbo_number: string
          notes: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          btw_number?: string | null
          company_name: string
          contact_email: string
          contact_name: string
          contact_phone?: string | null
          created_at?: string
          id?: string
          kbo_number: string
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          btw_number?: string | null
          company_name?: string
          contact_email?: string
          contact_name?: string
          contact_phone?: string | null
          created_at?: string
          id?: string
          kbo_number?: string
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      company_signup_attribution: {
        Row: {
          company_id: string
          created_at: string | null
          signup_at: string
          signup_campaign: string | null
          signup_gclid: string | null
          signup_medium: string | null
          signup_source: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string | null
          signup_at?: string
          signup_campaign?: string | null
          signup_gclid?: string | null
          signup_medium?: string | null
          signup_source?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string | null
          signup_at?: string
          signup_campaign?: string | null
          signup_gclid?: string | null
          signup_medium?: string | null
          signup_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_signup_attribution_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_signup_attribution_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_signup_attribution_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      company_stripe_snapshot: {
        Row: {
          company_id: string
          last_seen_customer_id: string | null
          last_seen_status: string | null
          last_seen_subscription_id: string | null
          snapshot_at: string
          sync_ok: boolean
        }
        ComputedFields: never
        Insert: {
          company_id: string
          last_seen_customer_id?: string | null
          last_seen_status?: string | null
          last_seen_subscription_id?: string | null
          snapshot_at?: string
          sync_ok?: boolean
        }
        Update: {
          company_id?: string
          last_seen_customer_id?: string | null
          last_seen_status?: string | null
          last_seen_subscription_id?: string | null
          snapshot_at?: string
          sync_ok?: boolean
        }
        Relationships: []
      }
      customers: {
        Row: {
          btw_number: string | null
          chiron_contract_registered: boolean
          company_id: string
          company_name: string | null
          contract_number: string | null
          contract_party: string | null
          contract_valid_from: string | null
          contract_valid_until: string | null
          created_at: string
          created_by: string | null
          customer_type: Database["public"]["Enums"]["customer_type"]
          default_dropoff_address: string | null
          default_pickup_address: string | null
          email: string | null
          id: string
          invoice_address: string | null
          is_archived: boolean
          name: string
          notes: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          btw_number?: string | null
          chiron_contract_registered?: boolean
          company_id: string
          company_name?: string | null
          contract_number?: string | null
          contract_party?: string | null
          contract_valid_from?: string | null
          contract_valid_until?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: Database["public"]["Enums"]["customer_type"]
          default_dropoff_address?: string | null
          default_pickup_address?: string | null
          email?: string | null
          id?: string
          invoice_address?: string | null
          is_archived?: boolean
          name: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          btw_number?: string | null
          chiron_contract_registered?: boolean
          company_id?: string
          company_name?: string | null
          contract_number?: string | null
          contract_party?: string | null
          contract_valid_from?: string | null
          contract_valid_until?: string | null
          created_at?: string
          created_by?: string | null
          customer_type?: Database["public"]["Enums"]["customer_type"]
          default_dropoff_address?: string | null
          default_pickup_address?: string | null
          email?: string | null
          id?: string
          invoice_address?: string | null
          is_archived?: boolean
          name?: string
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      driver_documents: {
        Row: {
          admin_feedback: string | null
          created_at: string
          document_type: Database["public"]["Enums"]["driver_document_type"]
          driver_id: string
          expiry_date: string | null
          file_url: string
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["entity_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_feedback?: string | null
          created_at?: string
          document_type: Database["public"]["Enums"]["driver_document_type"]
          driver_id: string
          expiry_date?: string | null
          file_url: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
        }
        Update: {
          admin_feedback?: string | null
          created_at?: string
          document_type?: Database["public"]["Enums"]["driver_document_type"]
          driver_id?: string
          expiry_date?: string | null
          file_url?: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_documents_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_push_queue: {
        Row: {
          created_at: string
          detail: string | null
          driver_id: string
          id: string
          kind: string
          processed_at: string | null
          ride_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          driver_id: string
          id?: string
          kind?: string
          processed_at?: string | null
          ride_id: string
          status?: string
        }
        Update: {
          created_at?: string
          detail?: string | null
          driver_id?: string
          id?: string
          kind?: string
          processed_at?: string | null
          ride_id?: string
          status?: string
        }
        Relationships: []
      }
      driver_push_tokens: {
        Row: {
          created_at: string
          driver_id: string
          environment: string | null
          id: string
          last_seen_at: string
          locale: string | null
          platform: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          driver_id: string
          environment?: string | null
          id?: string
          last_seen_at?: string
          locale?: string | null
          platform?: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          driver_id?: string
          environment?: string | null
          id?: string
          last_seen_at?: string
          locale?: string | null
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "driver_push_tokens_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
        ]
      }
      driver_shifts: {
        Row: {
          company_id: string
          created_at: string
          driver_id: string
          end_lat: number | null
          end_lng: number | null
          end_odometer_km: number | null
          ended_at: string | null
          id: string
          start_lat: number | null
          start_lng: number | null
          start_odometer_km: number
          started_at: string
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          driver_id: string
          end_lat?: number | null
          end_lng?: number | null
          end_odometer_km?: number | null
          ended_at?: string | null
          id?: string
          start_lat?: number | null
          start_lng?: number | null
          start_odometer_km: number
          started_at?: string
          vehicle_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          driver_id?: string
          end_lat?: number | null
          end_lng?: number | null
          end_odometer_km?: number | null
          ended_at?: string | null
          id?: string
          start_lat?: number | null
          start_lng?: number | null
          start_odometer_km?: number
          started_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "driver_shifts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_shifts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_shifts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "driver_shifts_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_shifts_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      drivers: {
        Row: {
          bestuurderspasnummer: string | null
          company_id: string
          created_at: string
          date_of_birth: string | null
          email: string
          first_name: string | null
          id: string
          internal_number: string | null
          is_online: boolean
          last_name: string | null
          name: string
          online_since: string | null
          status: Database["public"]["Enums"]["entity_status"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          bestuurderspasnummer?: string | null
          company_id: string
          created_at?: string
          date_of_birth?: string | null
          email: string
          first_name?: string | null
          id?: string
          internal_number?: string | null
          is_online?: boolean
          last_name?: string | null
          name: string
          online_since?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          bestuurderspasnummer?: string | null
          company_id?: string
          created_at?: string
          date_of_birth?: string | null
          email?: string
          first_name?: string | null
          id?: string
          internal_number?: string | null
          is_online?: boolean
          last_name?: string | null
          name?: string
          online_since?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "drivers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drivers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "drivers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      feedback_prompts_state: {
        Row: {
          last_csat_shown_at: string | null
          last_nps_answered_at: string | null
          last_nps_shown_at: string | null
          nps_dismissed_count: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_csat_shown_at?: string | null
          last_nps_answered_at?: string | null
          last_nps_shown_at?: string | null
          nps_dismissed_count?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          last_csat_shown_at?: string | null
          last_nps_answered_at?: string | null
          last_nps_shown_at?: string | null
          nps_dismissed_count?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      integration_key_hashes: {
        Row: {
          created_at: string
          key_sha256: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key_sha256: string
          name: string
        }
        Update: {
          created_at?: string
          key_sha256?: string
          name?: string
        }
        Relationships: []
      }
      lead_activities: {
        Row: {
          activity_type: string
          created_at: string
          description: string | null
          id: string
          lead_id: string
          performed_by: string | null
        }
        ComputedFields: never
        Insert: {
          activity_type?: string
          created_at?: string
          description?: string | null
          id?: string
          lead_id: string
          performed_by?: string | null
        }
        Update: {
          activity_type?: string
          created_at?: string
          description?: string | null
          id?: string
          lead_id?: string
          performed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lead_activities_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "pipeline_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_activities_performed_by_fkey"
            columns: ["performed_by"]
            isOneToOne: false
            referencedRelation: "sales_team"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_categories: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      lead_category_assignments: {
        Row: {
          category_id: string
          created_at: string
          lead_id: string
        }
        ComputedFields: never
        Insert: {
          category_id: string
          created_at?: string
          lead_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          lead_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_category_assignments_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "lead_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lead_category_assignments_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "pipeline_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      lead_notes: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          lead_id: string
          note: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id: string
          note: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          lead_id?: string
          note?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lead_notes_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "pipeline_leads"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_invoices: {
        Row: {
          admin_note: string | null
          amount_excl_vat: number
          amount_incl_vat: number
          billing_cycle: string
          billing_snapshot: NonNullable<Json>
          billit_attempts: number
          billit_last_attempt_at: string | null
          billit_last_error: string | null
          billit_order_id: string | null
          billit_status: string | null
          cancelled_at: string | null
          company_id: string
          created_at: string
          id: string
          invoice_number: string | null
          paid_at: string | null
          payment_method: string
          peppol_message_id: string | null
          peppol_sent_at: string | null
          peppol_status: string | null
          period_end: string
          period_start: string
          plan_name: string
          reminder_sent_at: string | null
          sent_at: string | null
          sepa_mandate_id: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          subscription_id: string | null
          updated_at: string
          vat_rate: number
          vehicle_count: number
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount_excl_vat: number
          amount_incl_vat: number
          billing_cycle: string
          billing_snapshot: NonNullable<Json>
          billit_attempts?: number
          billit_last_attempt_at?: string | null
          billit_last_error?: string | null
          billit_order_id?: string | null
          billit_status?: string | null
          cancelled_at?: string | null
          company_id: string
          created_at?: string
          id?: string
          invoice_number?: string | null
          paid_at?: string | null
          payment_method?: string
          peppol_message_id?: string | null
          peppol_sent_at?: string | null
          peppol_status?: string | null
          period_end: string
          period_start: string
          plan_name: string
          reminder_sent_at?: string | null
          sent_at?: string | null
          sepa_mandate_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subscription_id?: string | null
          updated_at?: string
          vat_rate?: number
          vehicle_count: number
        }
        Update: {
          admin_note?: string | null
          amount_excl_vat?: number
          amount_incl_vat?: number
          billing_cycle?: string
          billing_snapshot?: NonNullable<Json>
          billit_attempts?: number
          billit_last_attempt_at?: string | null
          billit_last_error?: string | null
          billit_order_id?: string | null
          billit_status?: string | null
          cancelled_at?: string | null
          company_id?: string
          created_at?: string
          id?: string
          invoice_number?: string | null
          paid_at?: string | null
          payment_method?: string
          peppol_message_id?: string | null
          peppol_sent_at?: string | null
          peppol_status?: string | null
          period_end?: string
          period_start?: string
          plan_name?: string
          reminder_sent_at?: string | null
          sent_at?: string | null
          sepa_mandate_id?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          subscription_id?: string | null
          updated_at?: string
          vat_rate?: number
          vehicle_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "manual_invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "manual_invoices_sepa_mandate_id_fkey"
            columns: ["sepa_mandate_id"]
            isOneToOne: false
            referencedRelation: "sepa_mandates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "manual_invoices_subscription_id_fkey"
            columns: ["subscription_id"]
            isOneToOne: false
            referencedRelation: "subscriptions"
            referencedColumns: ["id"]
          },
        ]
      }
      manual_subscription_audit: {
        Row: {
          action: string
          admin_id: string
          after: Json | null
          before: Json | null
          company_id: string
          created_at: string
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_id: string
          after?: Json | null
          before?: Json | null
          company_id: string
          created_at?: string
          id?: string
          reason?: string | null
        }
        Update: {
          action?: string
          admin_id?: string
          after?: Json | null
          before?: Json | null
          company_id?: string
          created_at?: string
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      pipeline_leads: {
        Row: {
          assigned_to: string | null
          city: string | null
          company: string
          contact_name: string | null
          created_at: string
          demo_date: string | null
          demo_location: string | null
          email: string | null
          follow_up_date: string | null
          house_number: string | null
          id: string
          last_contact_date: string | null
          notes: string | null
          phone: string | null
          pipeline_value: number
          postcode: string | null
          score: number
          source: string
          status: string
          street: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          city?: string | null
          company: string
          contact_name?: string | null
          created_at?: string
          demo_date?: string | null
          demo_location?: string | null
          email?: string | null
          follow_up_date?: string | null
          house_number?: string | null
          id?: string
          last_contact_date?: string | null
          notes?: string | null
          phone?: string | null
          pipeline_value?: number
          postcode?: string | null
          score?: number
          source?: string
          status?: string
          street?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          assigned_to?: string | null
          city?: string | null
          company?: string
          contact_name?: string | null
          created_at?: string
          demo_date?: string | null
          demo_location?: string | null
          email?: string | null
          follow_up_date?: string | null
          house_number?: string | null
          id?: string
          last_contact_date?: string | null
          notes?: string | null
          phone?: string | null
          pipeline_value?: number
          postcode?: string | null
          score?: number
          source?: string
          status?: string
          street?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      pricing_plans: {
        Row: {
          created_at: string | null
          id: string
          is_active: boolean | null
          max_vehicles: number | null
          min_vehicles: number
          name: string
          price_per_vehicle: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          max_vehicles?: number | null
          min_vehicles: number
          name: string
          price_per_vehicle: number
        }
        Update: {
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          max_vehicles?: number | null
          min_vehicles?: number
          name?: string
          price_per_vehicle?: number
        }
        Relationships: []
      }
      proactive_interventions: {
        Row: {
          assigned_to: string | null
          company_id: string
          created_at: string
          id: string
          payload: NonNullable<Json>
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          status: string
          trigger_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          company_id: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          status?: string
          trigger_type: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          company_id?: string
          created_at?: string
          id?: string
          payload?: NonNullable<Json>
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          status?: string
          trigger_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "proactive_interventions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proactive_interventions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "proactive_interventions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      public_booking_submissions: {
        Row: {
          company_id: string
          created_at: string
          error_code: string | null
          id: string
          ip_hash: string | null
          ride_id: string | null
          status: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          error_code?: string | null
          id?: string
          ip_hash?: string | null
          ride_id?: string | null
          status?: string
          user_agent?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          error_code?: string | null
          id?: string
          ip_hash?: string | null
          ride_id?: string | null
          status?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      ride_auto_close_audit: {
        Row: {
          accumulated_km: number | null
          chiron_error: string | null
          chiron_success: boolean
          closed_at: string
          company_id: string
          created_at: string
          end_lat: number | null
          end_lng: number | null
          id: string
          original_start_time: string | null
          payload: Json | null
          reason: string
          ride_id: string
          ritnummer: string
        }
        ComputedFields: never
        Insert: {
          accumulated_km?: number | null
          chiron_error?: string | null
          chiron_success?: boolean
          closed_at?: string
          company_id: string
          created_at?: string
          end_lat?: number | null
          end_lng?: number | null
          id?: string
          original_start_time?: string | null
          payload?: Json | null
          reason: string
          ride_id: string
          ritnummer: string
        }
        Update: {
          accumulated_km?: number | null
          chiron_error?: string | null
          chiron_success?: boolean
          closed_at?: string
          company_id?: string
          created_at?: string
          end_lat?: number | null
          end_lng?: number | null
          id?: string
          original_start_time?: string | null
          payload?: Json | null
          reason?: string
          ride_id?: string
          ritnummer?: string
        }
        Relationships: [
          {
            foreignKeyName: "ride_auto_close_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ride_auto_close_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ride_auto_close_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "ride_auto_close_audit_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "ride_chiron_status"
            referencedColumns: ["ride_id"]
          },
          {
            foreignKeyName: "ride_auto_close_audit_ride_id_fkey"
            columns: ["ride_id"]
            isOneToOne: false
            referencedRelation: "rides"
            referencedColumns: ["id"]
          },
        ]
      }
      rides: {
        Row: {
          accumulated_km: number | null
          accumulated_km_updated_at: string | null
          afstand_km: number | null
          arrived_at: string | null
          assigned_at: string | null
          auto_close_reason: string | null
          auto_closed_at: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          chiron_correlation_id: string | null
          chiron_issue_deadline: string | null
          chiron_issue_detail: string | null
          chiron_open_issue: string | null
          chiron_retry_until: string | null
          chiron_status: string | null
          company_id: string
          completed_at: string | null
          contractant: string | null
          contractnummer: string | null
          created_at: string
          created_by: string | null
          created_by_role: string | null
          customer_id: string | null
          driver_id: string | null
          driver_input_received_at: string | null
          driver_input_requested_at: string | null
          driver_late_completion: Json | null
          dropoff_address: string | null
          dropoff_lat: number | null
          dropoff_lng: number | null
          end_lat: number | null
          end_lng: number | null
          end_time: string | null
          id: string
          is_demo: boolean
          is_error: boolean | null
          kostprijs_eur: number | null
          last_gps_at: string | null
          last_gps_lat: number | null
          last_gps_lng: number | null
          manager_note: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          pickup_address: string | null
          pickup_lat: number | null
          pickup_lng: number | null
          pickup_time: string | null
          price_eur: number | null
          ride_status: Database["public"]["Enums"]["ride_status"]
          ritnummer: string
          start_lat: number | null
          start_lng: number | null
          start_time: string | null
          subregistratie: string | null
          vehicle_id: string | null
        }
        ComputedFields: never
        Insert: {
          accumulated_km?: number | null
          accumulated_km_updated_at?: string | null
          afstand_km?: number | null
          arrived_at?: string | null
          assigned_at?: string | null
          auto_close_reason?: string | null
          auto_closed_at?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          chiron_correlation_id?: string | null
          chiron_issue_deadline?: string | null
          chiron_issue_detail?: string | null
          chiron_open_issue?: string | null
          chiron_retry_until?: string | null
          chiron_status?: string | null
          company_id: string
          completed_at?: string | null
          contractant?: string | null
          contractnummer?: string | null
          created_at?: string
          created_by?: string | null
          created_by_role?: string | null
          customer_id?: string | null
          driver_id?: string | null
          driver_input_received_at?: string | null
          driver_input_requested_at?: string | null
          driver_late_completion?: Json | null
          dropoff_address?: string | null
          dropoff_lat?: number | null
          dropoff_lng?: number | null
          end_lat?: number | null
          end_lng?: number | null
          end_time?: string | null
          id?: string
          is_demo?: boolean
          is_error?: boolean | null
          kostprijs_eur?: number | null
          last_gps_at?: string | null
          last_gps_lat?: number | null
          last_gps_lng?: number | null
          manager_note?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          pickup_address?: string | null
          pickup_lat?: number | null
          pickup_lng?: number | null
          pickup_time?: string | null
          price_eur?: number | null
          ride_status?: Database["public"]["Enums"]["ride_status"]
          ritnummer: string
          start_lat?: number | null
          start_lng?: number | null
          start_time?: string | null
          subregistratie?: string | null
          vehicle_id?: string | null
        }
        Update: {
          accumulated_km?: number | null
          accumulated_km_updated_at?: string | null
          afstand_km?: number | null
          arrived_at?: string | null
          assigned_at?: string | null
          auto_close_reason?: string | null
          auto_closed_at?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          chiron_correlation_id?: string | null
          chiron_issue_deadline?: string | null
          chiron_issue_detail?: string | null
          chiron_open_issue?: string | null
          chiron_retry_until?: string | null
          chiron_status?: string | null
          company_id?: string
          completed_at?: string | null
          contractant?: string | null
          contractnummer?: string | null
          created_at?: string
          created_by?: string | null
          created_by_role?: string | null
          customer_id?: string | null
          driver_id?: string | null
          driver_input_received_at?: string | null
          driver_input_requested_at?: string | null
          driver_late_completion?: Json | null
          dropoff_address?: string | null
          dropoff_lat?: number | null
          dropoff_lng?: number | null
          end_lat?: number | null
          end_lng?: number | null
          end_time?: string | null
          id?: string
          is_demo?: boolean
          is_error?: boolean | null
          kostprijs_eur?: number | null
          last_gps_at?: string | null
          last_gps_lat?: number | null
          last_gps_lng?: number | null
          manager_note?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"] | null
          pickup_address?: string | null
          pickup_lat?: number | null
          pickup_lng?: number | null
          pickup_time?: string | null
          price_eur?: number | null
          ride_status?: Database["public"]["Enums"]["ride_status"]
          ritnummer?: string
          start_lat?: number | null
          start_lng?: number | null
          start_time?: string | null
          subregistratie?: string | null
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rides_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rides_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rides_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "rides_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rides_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rides_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_team: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          name: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      sepa_mandates: {
        Row: {
          account_country: string
          account_holder_name: string
          bic: string | null
          billit_mandate_id: string | null
          company_id: string
          company_name_snapshot: string | null
          consent_ip: string | null
          consent_user_agent: string | null
          created_at: string
          failure_reason: string | null
          iban: string
          id: string
          mandate_reference: string
          mandate_type: string
          revoked_at: string | null
          signed_at: string | null
          source: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_country?: string
          account_holder_name: string
          bic?: string | null
          billit_mandate_id?: string | null
          company_id: string
          company_name_snapshot?: string | null
          consent_ip?: string | null
          consent_user_agent?: string | null
          created_at?: string
          failure_reason?: string | null
          iban: string
          id?: string
          mandate_reference: string
          mandate_type?: string
          revoked_at?: string | null
          signed_at?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Update: {
          account_country?: string
          account_holder_name?: string
          bic?: string | null
          billit_mandate_id?: string | null
          company_id?: string
          company_name_snapshot?: string | null
          consent_ip?: string | null
          consent_user_agent?: string | null
          created_at?: string
          failure_reason?: string | null
          iban?: string
          id?: string
          mandate_reference?: string
          mandate_type?: string
          revoked_at?: string | null
          signed_at?: string | null
          source?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sepa_mandates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sepa_mandates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sepa_mandates_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      site_settings: {
        Row: {
          id: string
          key: string
          updated_at: string | null
          updated_by: string | null
          value: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          updated_at?: string | null
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string | null
          updated_by?: string | null
          value?: NonNullable<Json>
        }
        Relationships: []
      }
      stripe_invoices: {
        Row: {
          amount_tax: number | null
          amount_total: number | null
          billit_attempts: number
          billit_last_attempt_at: string | null
          billit_last_error: string | null
          billit_order_id: string | null
          billit_status: string | null
          company_id: string
          created_at: string
          currency: string | null
          hosted_invoice_url: string | null
          id: string
          invoice_number: string | null
          invoice_pdf_url: string | null
          paid_at: string | null
          peppol_error: string | null
          peppol_message_id: string | null
          peppol_sent_at: string | null
          peppol_status: string | null
          period_end: string | null
          period_start: string | null
          raw_payload: Json | null
          status: string
          stripe_customer_id: string | null
          stripe_invoice_id: string
          stripe_subscription_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_tax?: number | null
          amount_total?: number | null
          billit_attempts?: number
          billit_last_attempt_at?: string | null
          billit_last_error?: string | null
          billit_order_id?: string | null
          billit_status?: string | null
          company_id: string
          created_at?: string
          currency?: string | null
          hosted_invoice_url?: string | null
          id?: string
          invoice_number?: string | null
          invoice_pdf_url?: string | null
          paid_at?: string | null
          peppol_error?: string | null
          peppol_message_id?: string | null
          peppol_sent_at?: string | null
          peppol_status?: string | null
          period_end?: string | null
          period_start?: string | null
          raw_payload?: Json | null
          status: string
          stripe_customer_id?: string | null
          stripe_invoice_id: string
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Update: {
          amount_tax?: number | null
          amount_total?: number | null
          billit_attempts?: number
          billit_last_attempt_at?: string | null
          billit_last_error?: string | null
          billit_order_id?: string | null
          billit_status?: string | null
          company_id?: string
          created_at?: string
          currency?: string | null
          hosted_invoice_url?: string | null
          id?: string
          invoice_number?: string | null
          invoice_pdf_url?: string | null
          paid_at?: string | null
          peppol_error?: string | null
          peppol_message_id?: string | null
          peppol_sent_at?: string | null
          peppol_status?: string | null
          period_end?: string | null
          period_start?: string | null
          raw_payload?: Json | null
          status?: string
          stripe_customer_id?: string | null
          stripe_invoice_id?: string
          stripe_subscription_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "stripe_invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stripe_invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stripe_invoices_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      stripe_sync_runs: {
        Row: {
          companies_checked: number
          companies_updated: number
          errors: NonNullable<Json>
          finished_at: string | null
          id: string
          started_at: string
          triggered_by: string
        }
        ComputedFields: never
        Insert: {
          companies_checked?: number
          companies_updated?: number
          errors?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          started_at?: string
          triggered_by?: string
        }
        Update: {
          companies_checked?: number
          companies_updated?: number
          errors?: NonNullable<Json>
          finished_at?: string | null
          id?: string
          started_at?: string
          triggered_by?: string
        }
        Relationships: []
      }
      stripe_webhook_events: {
        Row: {
          company_id: string | null
          company_id_resolved: string | null
          customer_id: string | null
          db_update_ok: boolean | null
          error: string | null
          error_stack: string | null
          event_created_at: string | null
          event_id: string
          livemode: boolean | null
          payload: NonNullable<Json>
          processed_at: string | null
          received_at: string
          signature_verified: boolean | null
          status: string
          subscription_id: string | null
          type: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          company_id_resolved?: string | null
          customer_id?: string | null
          db_update_ok?: boolean | null
          error?: string | null
          error_stack?: string | null
          event_created_at?: string | null
          event_id: string
          livemode?: boolean | null
          payload: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
          signature_verified?: boolean | null
          status?: string
          subscription_id?: string | null
          type: string
        }
        Update: {
          company_id?: string | null
          company_id_resolved?: string | null
          customer_id?: string | null
          db_update_ok?: boolean | null
          error?: string | null
          error_stack?: string | null
          event_created_at?: string | null
          event_id?: string
          livemode?: boolean | null
          payload?: NonNullable<Json>
          processed_at?: string | null
          received_at?: string
          signature_verified?: boolean | null
          status?: string
          subscription_id?: string | null
          type?: string
        }
        Relationships: []
      }
      subscription_activations: {
        Row: {
          activated_at: string
          amount_excl_vat: number | null
          billing_cycle: string | null
          company_id: string
          id: string
          invoice_id: string | null
          metadata: Json | null
          plan_id: string | null
          plan_name: string | null
          source: string
          triggered_by: string | null
          vehicle_count: number | null
        }
        ComputedFields: never
        Insert: {
          activated_at?: string
          amount_excl_vat?: number | null
          billing_cycle?: string | null
          company_id: string
          id?: string
          invoice_id?: string | null
          metadata?: Json | null
          plan_id?: string | null
          plan_name?: string | null
          source: string
          triggered_by?: string | null
          vehicle_count?: number | null
        }
        Update: {
          activated_at?: string
          amount_excl_vat?: number | null
          billing_cycle?: string | null
          company_id?: string
          id?: string
          invoice_id?: string | null
          metadata?: Json | null
          plan_id?: string | null
          plan_name?: string | null
          source?: string
          triggered_by?: string | null
          vehicle_count?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "subscription_activations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_activations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_activations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "subscription_activations_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "manual_invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_activations_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "pricing_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          billing_cycle: string
          cancelled_at: string | null
          cancelled_reason: string | null
          company_id: string
          created_at: string
          id: string
          paused_at: string | null
          plan_id: string
          resumed_at: string | null
          started_at: string
          status: string
          terms_accepted_at: string
          terms_version: string | null
          trial_notification_sent_at: string | null
          updated_at: string
          vehicle_count: number
        }
        ComputedFields: never
        Insert: {
          billing_cycle: string
          cancelled_at?: string | null
          cancelled_reason?: string | null
          company_id: string
          created_at?: string
          id?: string
          paused_at?: string | null
          plan_id: string
          resumed_at?: string | null
          started_at?: string
          status?: string
          terms_accepted_at?: string
          terms_version?: string | null
          trial_notification_sent_at?: string | null
          updated_at?: string
          vehicle_count?: number
        }
        Update: {
          billing_cycle?: string
          cancelled_at?: string | null
          cancelled_reason?: string | null
          company_id?: string
          created_at?: string
          id?: string
          paused_at?: string | null
          plan_id?: string
          resumed_at?: string | null
          started_at?: string
          status?: string
          terms_accepted_at?: string
          terms_version?: string | null
          trial_notification_sent_at?: string | null
          updated_at?: string
          vehicle_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriptions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "pricing_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      tenant_branding: {
        Row: {
          color_preset: Database["public"]["Enums"]["branding_preset"]
          company_id: string
          custom_colors: Json | null
          logo_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color_preset?: Database["public"]["Enums"]["branding_preset"]
          company_id: string
          custom_colors?: Json | null
          logo_url?: string | null
          updated_at?: string
        }
        Update: {
          color_preset?: Database["public"]["Enums"]["branding_preset"]
          company_id?: string
          custom_colors?: Json | null
          logo_url?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tenant_branding_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_branding_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tenant_branding_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      testimonials: {
        Row: {
          company_name: string
          created_at: string | null
          display_order: number | null
          external_url: string | null
          id: string
          is_visible: boolean | null
          location: string
          quote_en: string
          quote_fr: string
          quote_nl: string
          rating: number | null
          role: string
          source: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          company_name: string
          created_at?: string | null
          display_order?: number | null
          external_url?: string | null
          id?: string
          is_visible?: boolean | null
          location: string
          quote_en: string
          quote_fr: string
          quote_nl: string
          rating?: number | null
          role: string
          source?: string | null
          updated_at?: string | null
        }
        Update: {
          company_name?: string
          created_at?: string | null
          display_order?: number | null
          external_url?: string | null
          id?: string
          is_visible?: boolean | null
          location?: string
          quote_en?: string
          quote_fr?: string
          quote_nl?: string
          rating?: number | null
          role?: string
          source?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      user_feedback: {
        Row: {
          comment: string | null
          company_id: string | null
          context: Json | null
          created_at: string
          feedback_type: string
          id: string
          resolved: boolean
          resolved_at: string | null
          route: string | null
          score: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          comment?: string | null
          company_id?: string | null
          context?: Json | null
          created_at?: string
          feedback_type: string
          id?: string
          resolved?: boolean
          resolved_at?: string | null
          route?: string | null
          score?: number | null
          user_id?: string | null
        }
        Update: {
          comment?: string | null
          company_id?: string | null
          context?: Json | null
          created_at?: string
          feedback_type?: string
          id?: string
          resolved?: boolean
          resolved_at?: string | null
          route?: string | null
          score?: number | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_feedback_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_feedback_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_feedback_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      user_roles: {
        Row: {
          company_id: string | null
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      ux_events: {
        Row: {
          company_id: string | null
          created_at: string
          event_name: string
          id: string
          payload: Json | null
          route: string | null
          session_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          event_name: string
          id?: string
          payload?: Json | null
          route?: string | null
          session_id?: string | null
          user_id?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string
          event_name?: string
          id?: string
          payload?: Json | null
          route?: string | null
          session_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ux_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ux_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ux_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      vehicle_documents: {
        Row: {
          admin_feedback: string | null
          created_at: string
          document_type: Database["public"]["Enums"]["vehicle_document_type"]
          expiry_date: string | null
          file_url: string
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["entity_status"]
          updated_at: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          admin_feedback?: string | null
          created_at?: string
          document_type: Database["public"]["Enums"]["vehicle_document_type"]
          expiry_date?: string | null
          file_url: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
          vehicle_id: string
        }
        Update: {
          admin_feedback?: string | null
          created_at?: string
          document_type?: Database["public"]["Enums"]["vehicle_document_type"]
          expiry_date?: string | null
          file_url?: string
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_documents_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicles: {
        Row: {
          brand: string | null
          company_id: string
          created_at: string
          id: string
          internal_number: string | null
          model: string | null
          nummerplaat: string
          status: Database["public"]["Enums"]["entity_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          company_id: string
          created_at?: string
          id?: string
          internal_number?: string | null
          model?: string | null
          nummerplaat: string
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
        }
        Update: {
          brand?: string | null
          company_id?: string
          created_at?: string
          id?: string
          internal_number?: string | null
          model?: string | null
          nummerplaat?: string
          status?: Database["public"]["Enums"]["entity_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vehicles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      website_leads: {
        Row: {
          company_name: string
          contact_name: string
          created_at: string
          email: string
          id: string
          ip_hash: string | null
          message: string | null
          phone: string | null
          status: string
          tenant_id: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          company_name: string
          contact_name: string
          created_at?: string
          email: string
          id?: string
          ip_hash?: string | null
          message?: string | null
          phone?: string | null
          status?: string
          tenant_id?: string | null
          user_agent?: string | null
        }
        Update: {
          company_name?: string
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          ip_hash?: string | null
          message?: string | null
          phone?: string | null
          status?: string
          tenant_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      companies_registration_confirmation: {
        Row: {
          created_at: string | null
          id: string | null
          status: Database["public"]["Enums"]["entity_status"] | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string | null
          status?: Database["public"]["Enums"]["entity_status"] | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          status?: Database["public"]["Enums"]["entity_status"] | null
        }
        Relationships: []
      }
      company_api_credentials_safe: {
        Row: {
          api_key_masked: string | null
          client_id: string | null
          client_secret_masked: string | null
          company_id: string | null
          created_at: string | null
          display_name: string | null
          environment: Database["public"]["Enums"]["api_environment"] | null
          id: string | null
          is_active: boolean | null
          provider: Database["public"]["Enums"]["api_provider"] | null
          test_phase_completed_at: string | null
          updated_at: string | null
          webhook_url: string | null
        }
        ComputedFields: never
        Insert: {
          api_key_masked?: never
          client_id?: string | null
          client_secret_masked?: never
          company_id?: string | null
          created_at?: string | null
          display_name?: string | null
          environment?: Database["public"]["Enums"]["api_environment"] | null
          id?: string | null
          is_active?: boolean | null
          provider?: Database["public"]["Enums"]["api_provider"] | null
          test_phase_completed_at?: string | null
          updated_at?: string | null
          webhook_url?: string | null
        }
        Update: {
          api_key_masked?: never
          client_id?: string | null
          client_secret_masked?: never
          company_id?: string | null
          created_at?: string | null
          display_name?: string | null
          environment?: Database["public"]["Enums"]["api_environment"] | null
          id?: string | null
          is_active?: boolean | null
          provider?: Database["public"]["Enums"]["api_provider"] | null
          test_phase_completed_at?: string | null
          updated_at?: string | null
          webhook_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "company_api_credentials_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_api_credentials_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "company_api_credentials_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      ride_chiron_status: {
        Row: {
          aankomst_attempts: number | null
          aankomst_error: string | null
          aankomst_error_codes: string[] | null
          aankomst_outbox_id: string | null
          aankomst_state: string | null
          company_id: string | null
          ride_id: string | null
          ritnummer: string | null
          vertrek_attempts: number | null
          vertrek_error: string | null
          vertrek_error_codes: string[] | null
          vertrek_outbox_id: string | null
          vertrek_state: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "rides_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rides_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies_registration_confirmation"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rides_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "v_company_billing"
            referencedColumns: ["company_id"]
          },
        ]
      }
      v_company_billing: {
        Row: {
          address_line1: string | null
          address_line2: string | null
          billing_email: string | null
          city: string | null
          company_id: string | null
          company_name: string | null
          contact_name: string | null
          country: string | null
          created_at: string | null
          has_address: boolean | null
          has_company_override: boolean | null
          has_contact_override: boolean | null
          has_email_override: boolean | null
          has_vat_override: boolean | null
          peppol_endpoint_id: string | null
          peppol_id: string | null
          peppol_scheme_id: string | null
          postal_code: string | null
          stripe_customer_id: string | null
          synced_to_stripe_at: string | null
          updated_at: string | null
          vat_number: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      _can_manage_company: { Args: { _company_id: string }; Returns: boolean }
      _chiron_check_zero_price_contract: {
        Args: {
          _nr: string
          _party: string
          _ride: Omit<
            Database["public"]["Tables"]["rides"]["Row"],
            Database["public"]["Tables"]["rides"]["ComputedFields"]
          >
        }
        Returns: {
          nr: string
          party: string
        }[]
      }
      _chiron_ride_gate: {
        Args: {
          _is_start: boolean
          _ride: Omit<
            Database["public"]["Tables"]["rides"]["Row"],
            Database["public"]["Tables"]["rides"]["ComputedFields"]
          >
          _skip_payment?: boolean
        }
        Returns: undefined
      }
      _company_read_allowed: {
        Args: { p_company_id: string }
        Returns: boolean
      }
      _complete_ride_core: {
        Args: {
          _afstand_km: number
          _betaalwijze: string
          _contractant: string
          _contractnummer: string
          _lat: number
          _lng: number
          _prijs_eur: number
          _ts: string
          r: Omit<
            Database["public"]["Tables"]["rides"]["Row"],
            Database["public"]["Tables"]["rides"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      _get_effective_subscription_unchecked: {
        Args: { p_company_id: string }
        Returns: Json
      }
      _get_lifecycle_state_unchecked: {
        Args: { p_company_id: string }
        Returns: Json
      }
      _get_onboarding_status_unchecked: {
        Args: { p_company_id: string }
        Returns: Json
      }
      activate_manual_subscription: {
        Args: {
          _billing_cycle: string
          _company_id: string
          _plan_id: string
          _terms_version?: string
          _vehicle_count: number
        }
        Returns: Json
      }
      activate_paid_subscription: {
        Args: { _company_id: string; _source?: string; _triggered_by?: string }
        Returns: Json
      }
      admin_billing_gate_list: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_cancel_manual_subscription: {
        Args: { _company_id: string; _reason?: string }
        Returns: Json
      }
      admin_cancel_subscription: {
        Args: { _company_id: string; _reason?: string }
        Returns: Json
      }
      admin_delete_company_chiron_data: {
        Args: { _company_id: string }
        Returns: Json
      }
      admin_find_user_by_email: {
        Args: { _email: string }
        Returns: {
          email: string
          id: string
        }[]
      }
      admin_grant_manual_subscription:
        | {
            Args: {
              _company_id: string
              _ends_at: string
              _plan_id: string
              _reason: string
              _replace_existing?: boolean
              _starts_at: string
              _user_id: string
              _vehicle_count: number
            }
            Returns: Json
          }
        | {
            Args: {
              _admin_id?: string
              _company_id: string
              _ends_at: string
              _plan_id: string
              _reason: string
              _replace_existing?: boolean
              _starts_at: string
              _user_id: string
              _vehicle_count: number
            }
            Returns: Json
          }
      admin_pause_subscription: {
        Args: { _company_id: string; _reason?: string }
        Returns: Json
      }
      admin_resume_subscription: {
        Args: { _company_id: string }
        Returns: Json
      }
      admin_search_managers: {
        Args: { _query: string }
        Returns: {
          company_id: string
          company_name: string
          display_name: string
          email: string
          email_confirmed: boolean
          user_id: string
        }[]
      }
      admin_set_billing_gate: {
        Args: { _block_after: string; _company_id: string; _exempt: boolean }
        Returns: Json
      }
      admin_set_credential_active: {
        Args: { _active: boolean; _id: string }
        Returns: Json
      }
      admin_update_company_verification: {
        Args: { p_company_id: string; p_notes: string; p_status: string }
        Returns: undefined
      }
      admin_update_invoice_status: {
        Args: {
          _invoice_id: string
          _note?: string
          _status: Database["public"]["Enums"]["invoice_status"]
        }
        Returns: Json
      }
      apply_retention_offer: {
        Args: { _company_id: string; _offer_type: string; _payload?: Json }
        Returns: Json
      }
      apply_stripe_subscription: {
        Args: { _company_id: string; _patch: Json }
        Returns: undefined
      }
      assert_billing_complete: { Args: { _company_id: string }; Returns: Json }
      auto_complete_ride: {
        Args: { _reason: string; _ride_id: string }
        Returns: Json
      }
      auto_resume_expired_pauses: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      billing_gate_status: { Args: { _company_id: string }; Returns: Json }
      cache_chiron_test_ride_addresses: {
        Args: {
          _archive_id: string
          _dropoff_address?: string
          _pickup_address?: string
        }
        Returns: undefined
      }
      cancel_my_subscription: {
        Args: { _company_id: string; _reason?: string }
        Returns: Json
      }
      check_registration_rate_limit: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      claim_chiron_outbox: {
        Args: { _id?: string; _limit?: number }
        Returns: {
          attempts: number
          broncreatiedatum: string
          company_id: string
          correction_log: NonNullable<Json>
          created_at: string
          environment: string
          escalated_at: string | null
          id: string
          last_error_codes: string[] | null
          last_error_message: string | null
          last_http_status: number | null
          last_response: Json | null
          locked_at: string | null
          message_type: string
          next_attempt_at: string
          payload: NonNullable<Json>
          pii_masked_at: string | null
          request_body: string | null
          ride_id: string | null
          ritnummer: string
          sent_at: string | null
          state: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "chiron_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      cleanup_old_ride_data: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      complete_chiron_test_phase: {
        Args: { _company_id: string }
        Returns: Json
      }
      complete_ride: {
        Args: {
          _afstand_km: number
          _betaalwijze: string
          _contractant?: string
          _contractnummer?: string
          _lat: number
          _lng: number
          _offline?: boolean
          _prijs_eur: number
          _ride_id: string
          _ts: string
        }
        Returns: Json
      }
      confirm_billing_remediation: {
        Args: { _company_id: string; _subscription_id: string }
        Returns: undefined
      }
      correct_and_resend_outbox: {
        Args: { _fields: Json; _id: string }
        Returns: Json
      }
      create_public_booking: {
        Args: {
          _customer_email: string
          _customer_name: string
          _customer_phone: string
          _dropoff_address: string
          _dropoff_lat: number
          _dropoff_lng: number
          _ip_hash: string
          _pickup_address: string
          _pickup_lat: number
          _pickup_lng: number
          _pickup_time: string
          _price_eur: number
          _slug: string
          _user_agent: string
        }
        Returns: Json
      }
      create_registration_company: {
        Args: {
          p_btw_number: string
          p_contact_email: string
          p_contact_phone: string
          p_kbo_number: string
          p_name: string
        }
        Returns: string
      }
      delete_email: {
        Args: { message_id: number; queue_name: string }
        Returns: boolean
      }
      detect_broken_api_companies: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_id: string
          company_name: string
          contact_email: string
          current_alert_level: number
          hours_since_first_alert: number
          last_error_at: string
          last_error_code: string
          last_success_at: string
          next_alert_level: number
        }[]
      }
      detect_stuck_users: {
        Args: Record<PropertyKey, never>
        Returns: {
          inserted_count: number
          trigger_type: string
        }[]
      }
      driver_end_shift: {
        Args: { _lat?: number; _lng?: number; _odometer_km: number }
        Returns: Json
      }
      driver_start_shift: {
        Args: { _lat?: number; _lng?: number; _odometer_km: number }
        Returns: Json
      }
      driver_submit_arrival:
        | {
            Args: {
              _afstand_km: number
              _lat: number
              _lng: number
              _ride_id: string
              _ts: string
            }
            Returns: Json
          }
        | {
            Args: {
              _afstand_km: number
              _lat: number
              _lng: number
              _prijs_eur: number
              _ride_id: string
              _ts: string
            }
            Returns: Json
          }
      email_queue_dispatch: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      enqueue_email: {
        Args: { payload: Json; queue_name: string }
        Returns: number
      }
      expire_manual_subscriptions: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      export_revenue_lines: {
        Args: { p_from: string; p_key: string }
        Returns: {
          amount: number
          description: string
          external_id: string
          month: string
        }[]
      }
      generate_invoice_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      generate_sepa_mandate_reference: {
        Args: { p_company_id: string }
        Returns: string
      }
      get_admin_api_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          auth_method: string
          company_id: string
          company_name: string
          environment: string
          errors_7d: number
          is_active: boolean
          kbo_number: string
          last_error_at: string
          last_error_note: string
          rides_24h: number
          test_completed_at: string
          test_success_unique: number
          test_total: number
        }[]
      }
      get_admin_chiron_compliance: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_id: string
          company_name: string
          expired: number
          last_success_at: string
          open_departures: number
          pending: number
          rides_total: number
          sent: number
          sent_with_warnings: number
          to_correct: number
        }[]
      }
      get_admin_company_details: {
        Args: { company_uuid: string }
        Returns: Json
      }
      get_admin_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      get_chiron_notification_candidates: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_id: string
          company_name: string
          contact_email: string
          deadline: string
          error_codes: string[]
          error_message: string
          item_key: string
          kind: string
          last_batch_at: string
          message_type: string
          ritnummer: string
        }[]
      }
      get_company_signup_attribution: {
        Args: { p_company_id: string }
        Returns: {
          signup_at: string
          signup_campaign: string
          signup_gclid: string
          signup_medium: string
          signup_source: string
        }[]
      }
      get_current_user_auth_info: {
        Args: Record<PropertyKey, never>
        Returns: {
          user_company_id: string
          user_driver_id: string
          user_role: Database["public"]["Enums"]["app_role"]
        }[]
      }
      get_dispatch_driver_suggestions: {
        Args: { company_uuid: string; pickup_lat?: number; pickup_lng?: number }
        Returns: {
          active_ride_status: string
          distance_km: number
          driver_id: string
          driver_name: string
          has_active_ride: boolean
          is_online: boolean
          last_known_lat: number
          last_known_lng: number
          nummerplaat: string
          vehicle_id: string
        }[]
      }
      get_driver_company_id: { Args: { _user_id: string }; Returns: string }
      get_effective_subscription: {
        Args: { p_company_id: string }
        Returns: Json
      }
      get_lifecycle_state: { Args: { p_company_id: string }; Returns: Json }
      get_my_pending_arrivals: {
        Args: Record<PropertyKey, never>
        Returns: {
          deadline: string
          id: string
          pickup_address: string
          price_eur: number
          start_time: string
        }[]
      }
      get_onboarding_status: { Args: { p_company_id: string }; Returns: Json }
      get_public_booking_config: { Args: { _slug: string }; Returns: Json }
      get_rides_stats: { Args: { p_company_id: string }; Returns: Json }
      get_stripe_drift: {
        Args: Record<PropertyKey, never>
        Returns: {
          billing_mrr: number
          company_id: string
          company_name: string
          last_seen_status: string
          last_stripe_sync_at: string
          reason: string
          snapshot_at: string
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          subscription_status: string
        }[]
      }
      get_user_company_id: { Args: { _user_id: string }; Returns: string }
      get_voice_of_customer_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_sales_with_access: {
        Args: { _assigned_to: string; _status: string; _user_id: string }
        Returns: boolean
      }
      log_client_error: {
        Args: {
          _company_id: string
          _component_stack: string
          _error_message: string
          _error_stack: string
          _page_url: string
          _severity: string
          _user_agent: string
          _user_role: string
        }
        Returns: undefined
      }
      manager_complete_open_ride: {
        Args: {
          _afstand_km: number
          _contractant?: string
          _contractnummer?: string
          _lat: number
          _lng: number
          _prijs_eur: number
          _ride_id: string
          _ts: string
        }
        Returns: Json
      }
      manager_flag_missing_arrival: {
        Args: { _ride_id: string }
        Returns: Json
      }
      manager_set_ride_note: {
        Args: { _is_error: boolean; _note: string; _ride_id: string }
        Returns: Json
      }
      mark_api_alert_sent: {
        Args: { p_company_id: string; p_level: number }
        Returns: undefined
      }
      mask_chiron_json: { Args: { j: Json }; Returns: Json }
      mask_old_chiron_payloads: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      move_to_dlq: {
        Args: {
          dlq_name: string
          message_id: number
          payload: Json
          source_queue: string
        }
        Returns: number
      }
      pause_my_subscription: {
        Args: { _company_id: string; _months: number; _reason?: string }
        Returns: Json
      }
      public_booking_recent_count: {
        Args: { _ip_hash: string; _slug: string }
        Returns: Json
      }
      read_email_batch: {
        Args: { batch_size: number; queue_name: string; vt: number }
        Returns: {
          message: Json
          msg_id: number
          read_ct: number
        }[]
      }
      refresh_billing_grace: {
        Args: { _company_id?: string }
        Returns: undefined
      }
      report_offline_action_failure: {
        Args: {
          _error_code: string
          _error_message: string
          _kind: string
          _lat: number
          _lng: number
          _ride_id: string
          _ts: string
        }
        Returns: Json
      }
      reset_chiron_test_phase: { Args: { _company_id: string }; Returns: Json }
      resolve_intervention: {
        Args: { _id: string; _note?: string; _status: string }
        Returns: undefined
      }
      resolve_open_departure: {
        Args: { _note: string; _ride_id: string }
        Returns: Json
      }
      resume_my_subscription: { Args: { _company_id: string }; Returns: Json }
      retry_driver_push_jobs: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      reveal_driver_pass_number: {
        Args: { _driver_id: string }
        Returns: string
      }
      select_plan: {
        Args: {
          p_company_id: string
          p_plan_id: string
          p_vehicle_count: number
        }
        Returns: undefined
      }
      set_sepa_mandate_ref_prefix: {
        Args: { p_company_id: string; p_prefix: string }
        Returns: undefined
      }
      should_show_nps_prompt: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      slugify_company_name: { Args: { _name: string }; Returns: string }
      start_ride: {
        Args: {
          _lat: number
          _lng: number
          _offline?: boolean
          _ride_id: string
          _ts: string
        }
        Returns: Json
      }
      verify_cron_secret: { Args: { _secret: string }; Returns: boolean }
    }
    Enums: {
      api_environment: "test" | "production"
      api_help_status: "pending" | "in_progress" | "completed" | "cancelled"
      api_provider: "chiron" | "uber" | "bolt" | "other"
      app_role: "platform_admin" | "company_manager" | "driver" | "sales"
      branding_preset: "default" | "blue" | "mono" | "dark" | "custom"
      company_document_type: "exploitatievergunning"
      company_lifecycle_state:
        | "onboarding_free"
        | "onboarding_in_progress"
        | "api_not_configured"
        | "api_validating"
        | "api_configured"
        | "active_paid_subscription"
        | "paused"
        | "cancelled"
      contact_method: "email" | "phone"
      customer_type: "particulier" | "zakelijk" | "contract"
      driver_document_type: "passport_id" | "rijbewijs" | "bestuurderspas"
      entity_status:
        | "draft"
        | "pending_validation"
        | "active"
        | "suspended"
        | "expired"
        | "rejected"
      invoice_status: "to_send" | "sent" | "paid" | "cancelled"
      payment_method: "cash" | "card" | "contract" | "app"
      ride_status:
        | "draft"
        | "assigned"
        | "started"
        | "arrived"
        | "completed"
        | "cancelled"
      vehicle_document_type:
        | "keuringsbewijs"
        | "papieren_wagen"
        | "exploitatievergunning"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      api_environment: ["test", "production"],
      api_help_status: ["pending", "in_progress", "completed", "cancelled"],
      api_provider: ["chiron", "uber", "bolt", "other"],
      app_role: ["platform_admin", "company_manager", "driver", "sales"],
      branding_preset: ["default", "blue", "mono", "dark", "custom"],
      company_document_type: ["exploitatievergunning"],
      company_lifecycle_state: [
        "onboarding_free",
        "onboarding_in_progress",
        "api_not_configured",
        "api_validating",
        "api_configured",
        "active_paid_subscription",
        "paused",
        "cancelled",
      ],
      contact_method: ["email", "phone"],
      customer_type: ["particulier", "zakelijk", "contract"],
      driver_document_type: ["passport_id", "rijbewijs", "bestuurderspas"],
      entity_status: [
        "draft",
        "pending_validation",
        "active",
        "suspended",
        "expired",
        "rejected",
      ],
      invoice_status: ["to_send", "sent", "paid", "cancelled"],
      payment_method: ["cash", "card", "contract", "app"],
      ride_status: [
        "draft",
        "assigned",
        "started",
        "arrived",
        "completed",
        "cancelled",
      ],
      vehicle_document_type: [
        "keuringsbewijs",
        "papieren_wagen",
        "exploitatievergunning",
      ],
    },
  },
} as const
