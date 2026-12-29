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
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          after: Json | null
          before: Json | null
          created_at: string
          entity: string
          entity_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity: string
          entity_id: string
          id?: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          after?: Json | null
          before?: Json | null
          created_at?: string
          entity?: string
          entity_id?: string
          id?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          id: string
          name_en: string
          name_fr: string
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name_en: string
          name_fr: string
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name_en?: string
          name_fr?: string
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      delivery_zones: {
        Row: {
          active: boolean
          cod_allowed: boolean
          created_at: string
          fee_xaf: number | null
          id: string
          mode: Database["public"]["Enums"]["delivery_mode"]
          name_en: string
          name_fr: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          cod_allowed?: boolean
          created_at?: string
          fee_xaf?: number | null
          id?: string
          mode: Database["public"]["Enums"]["delivery_mode"]
          name_en: string
          name_fr: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          cod_allowed?: boolean
          created_at?: string
          fee_xaf?: number | null
          id?: string
          mode?: Database["public"]["Enums"]["delivery_mode"]
          name_en?: string
          name_fr?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_outbox: {
        Row: {
          attempts: number
          claim_id: string | null
          created_at: string
          dedupe_key: string
          id: string
          last_error: string | null
          locale: string
          next_attempt_at: string
          order_id: string | null
          payload: NonNullable<Json>
          recipient: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["email_status"]
          template: Database["public"]["Enums"]["email_template"]
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claim_id?: string | null
          created_at?: string
          dedupe_key: string
          id?: string
          last_error?: string | null
          locale: string
          next_attempt_at?: string
          order_id?: string | null
          payload?: NonNullable<Json>
          recipient?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["email_status"]
          template: Database["public"]["Enums"]["email_template"]
        }
        Update: {
          attempts?: number
          claim_id?: string | null
          created_at?: string
          dedupe_key?: string
          id?: string
          last_error?: string | null
          locale?: string
          next_attempt_at?: string
          order_id?: string | null
          payload?: NonNullable<Json>
          recipient?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["email_status"]
          template?: Database["public"]["Enums"]["email_template"]
        }
        Relationships: [
          {
            foreignKeyName: "email_outbox_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_events: {
        Row: {
          actor_id: string | null
          created_at: string
          from_status: Database["public"]["Enums"]["order_status"] | null
          id: string
          note: string | null
          order_id: string
          to_status: Database["public"]["Enums"]["order_status"] | null
          type: Database["public"]["Enums"]["order_event_type"]
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          note?: string | null
          order_id: string
          to_status?: Database["public"]["Enums"]["order_status"] | null
          type: Database["public"]["Enums"]["order_event_type"]
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          from_status?: Database["public"]["Enums"]["order_status"] | null
          id?: string
          note?: string | null
          order_id?: string
          to_status?: Database["public"]["Enums"]["order_status"] | null
          type?: Database["public"]["Enums"]["order_event_type"]
        }
        Relationships: [
          {
            foreignKeyName: "order_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          id: string
          line_total_xaf: number | null
          name_en: string
          name_fr: string
          order_id: string
          quantity: number
          set_id: string | null
          size_label_en: string | null
          size_label_fr: string | null
          unit_price_xaf: number
          variant_id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          line_total_xaf?: never
          name_en: string
          name_fr: string
          order_id: string
          quantity: number
          set_id?: string | null
          size_label_en?: string | null
          size_label_fr?: string | null
          unit_price_xaf: number
          variant_id?: string | null
        }
        Update: {
          id?: string
          line_total_xaf?: never
          name_en?: string
          name_fr?: string
          order_id?: string
          quantity?: number
          set_id?: string | null
          size_label_en?: string | null
          size_label_fr?: string | null
          unit_price_xaf?: number
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          access_token_hash: string
          address: string
          created_at: string
          customer_email: string | null
          customer_name: string
          customer_note: string | null
          customer_phone: string
          delivery_fee_xaf: number | null
          delivery_mode: Database["public"]["Enums"]["delivery_mode"]
          id: string
          idempotency_key: string
          locale: string
          number: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          status: Database["public"]["Enums"]["order_status"]
          subtotal_xaf: number
          total_xaf: number | null
          updated_at: string
          zone_id: string
          zone_name_en: string
          zone_name_fr: string
        }
        ComputedFields: never
        Insert: {
          access_token_hash: string
          address: string
          created_at?: string
          customer_email?: string | null
          customer_name: string
          customer_note?: string | null
          customer_phone: string
          delivery_fee_xaf?: number | null
          delivery_mode: Database["public"]["Enums"]["delivery_mode"]
          id?: string
          idempotency_key: string
          locale: string
          number?: string
          payment_method: Database["public"]["Enums"]["payment_method"]
          status: Database["public"]["Enums"]["order_status"]
          subtotal_xaf: number
          total_xaf?: never
          updated_at?: string
          zone_id: string
          zone_name_en: string
          zone_name_fr: string
        }
        Update: {
          access_token_hash?: string
          address?: string
          created_at?: string
          customer_email?: string | null
          customer_name?: string
          customer_note?: string | null
          customer_phone?: string
          delivery_fee_xaf?: number | null
          delivery_mode?: Database["public"]["Enums"]["delivery_mode"]
          id?: string
          idempotency_key?: string
          locale?: string
          number?: string
          payment_method?: Database["public"]["Enums"]["payment_method"]
          status?: Database["public"]["Enums"]["order_status"]
          subtotal_xaf?: number
          total_xaf?: never
          updated_at?: string
          zone_id?: string
          zone_name_en?: string
          zone_name_fr?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "delivery_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_accounts: {
        Row: {
          account_name: string
          active: boolean
          created_at: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          number: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account_name: string
          active?: boolean
          created_at?: string
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          number: string
          updated_at?: string
        }
        Update: {
          account_name?: string
          active?: boolean
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          number?: string
          updated_at?: string
        }
        Relationships: []
      }
      payment_proofs: {
        Row: {
          created_at: string
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          order_id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["proof_status"]
          storage_path: string
          transaction_id: string
          transaction_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          order_id: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["proof_status"]
          storage_path: string
          transaction_id: string
          transaction_key?: never
        }
        Update: {
          created_at?: string
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          order_id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["proof_status"]
          storage_path?: string
          transaction_id?: string
          transaction_key?: never
        }
        Relationships: [
          {
            foreignKeyName: "payment_proofs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_proofs_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          alt_en: string
          alt_fr: string
          created_at: string
          id: string
          path: string
          product_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          alt_en: string
          alt_fr: string
          created_at?: string
          id?: string
          path: string
          product_id: string
          sort_order?: number
        }
        Update: {
          alt_en?: string
          alt_fr?: string
          created_at?: string
          id?: string
          path?: string
          product_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          available: boolean
          created_at: string
          id: string
          is_default: boolean
          low_stock_at: number | null
          price_xaf: number | null
          product_id: string
          size_label_en: string
          size_label_fr: string
          sort_order: number
          stock: number
          track_stock: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          available?: boolean
          created_at?: string
          id?: string
          is_default?: boolean
          low_stock_at?: number | null
          price_xaf?: number | null
          product_id: string
          size_label_en: string
          size_label_fr: string
          sort_order?: number
          stock?: number
          track_stock?: boolean
          updated_at?: string
        }
        Update: {
          available?: boolean
          created_at?: string
          id?: string
          is_default?: boolean
          low_stock_at?: number | null
          price_xaf?: number | null
          product_id?: string
          size_label_en?: string
          size_label_fr?: string
          sort_order?: number
          stock?: number
          track_stock?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          adults_only: boolean
          benefits_en: string | null
          benefits_fr: string | null
          category_id: string
          created_at: string
          description_en: string | null
          description_fr: string | null
          id: string
          ingredients: string | null
          name_en: string
          name_fr: string | null
          precautions_en: string | null
          precautions_fr: string | null
          showroom_key: string | null
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["publish_status"]
          updated_at: string
          usage_en: string | null
          usage_fr: string | null
        }
        ComputedFields: never
        Insert: {
          adults_only?: boolean
          benefits_en?: string | null
          benefits_fr?: string | null
          category_id: string
          created_at?: string
          description_en?: string | null
          description_fr?: string | null
          id?: string
          ingredients?: string | null
          name_en: string
          name_fr?: string | null
          precautions_en?: string | null
          precautions_fr?: string | null
          showroom_key?: string | null
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["publish_status"]
          updated_at?: string
          usage_en?: string | null
          usage_fr?: string | null
        }
        Update: {
          adults_only?: boolean
          benefits_en?: string | null
          benefits_fr?: string | null
          category_id?: string
          created_at?: string
          description_en?: string | null
          description_fr?: string | null
          id?: string
          ingredients?: string | null
          name_en?: string
          name_fr?: string | null
          precautions_en?: string | null
          precautions_fr?: string | null
          showroom_key?: string | null
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["publish_status"]
          updated_at?: string
          usage_en?: string | null
          usage_fr?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          active: boolean
          created_at: string
          full_name: string
          id: string
          role: Database["public"]["Enums"]["staff_role"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          full_name: string
          id: string
          role?: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          full_name?: string
          id?: string
          role?: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          count: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          count: number
          key: string
          window_start: string
        }
        Update: {
          count?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      services: {
        Row: {
          category: Database["public"]["Enums"]["service_category"]
          created_at: string
          description_en: string | null
          description_fr: string | null
          duration_minutes: number | null
          id: string
          name_en: string
          name_fr: string | null
          photo_alt_en: string | null
          photo_alt_fr: string | null
          photo_path: string | null
          price_from: boolean
          price_xaf: number | null
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["publish_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: Database["public"]["Enums"]["service_category"]
          created_at?: string
          description_en?: string | null
          description_fr?: string | null
          duration_minutes?: number | null
          id?: string
          name_en: string
          name_fr?: string | null
          photo_alt_en?: string | null
          photo_alt_fr?: string | null
          photo_path?: string | null
          price_from?: boolean
          price_xaf?: number | null
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["publish_status"]
          updated_at?: string
        }
        Update: {
          category?: Database["public"]["Enums"]["service_category"]
          created_at?: string
          description_en?: string | null
          description_fr?: string | null
          duration_minutes?: number | null
          id?: string
          name_en?: string
          name_fr?: string | null
          photo_alt_en?: string | null
          photo_alt_fr?: string | null
          photo_path?: string | null
          price_from?: boolean
          price_xaf?: number | null
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["publish_status"]
          updated_at?: string
        }
        Relationships: []
      }
      set_items: {
        Row: {
          id: string
          quantity: number
          set_id: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          quantity?: number
          set_id: string
          variant_id: string
        }
        Update: {
          id?: string
          quantity?: number
          set_id?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "set_items_set_id_fkey"
            columns: ["set_id"]
            isOneToOne: false
            referencedRelation: "sets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "set_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      sets: {
        Row: {
          created_at: string
          description_en: string | null
          description_fr: string | null
          id: string
          name_en: string
          name_fr: string | null
          price_xaf: number | null
          slug: string
          sort_order: number
          status: Database["public"]["Enums"]["publish_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description_en?: string | null
          description_fr?: string | null
          id?: string
          name_en: string
          name_fr?: string | null
          price_xaf?: number | null
          slug: string
          sort_order?: number
          status?: Database["public"]["Enums"]["publish_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          description_en?: string | null
          description_fr?: string | null
          id?: string
          name_en?: string
          name_fr?: string | null
          price_xaf?: number | null
          slug?: string
          sort_order?: number
          status?: Database["public"]["Enums"]["publish_status"]
          updated_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          announcement_en: string | null
          announcement_fr: string | null
          id: boolean
          order_email: string | null
          updated_at: string
          whatsapp_numbers: string[]
        }
        ComputedFields: never
        Insert: {
          announcement_en?: string | null
          announcement_fr?: string | null
          id?: boolean
          order_email?: string | null
          updated_at?: string
          whatsapp_numbers?: string[]
        }
        Update: {
          announcement_en?: string | null
          announcement_fr?: string | null
          id?: boolean
          order_email?: string | null
          updated_at?: string
          whatsapp_numbers?: string[]
        }
        Relationships: []
      }
      stock_reservations: {
        Row: {
          order_id: string
          quantity: number
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          order_id: string
          quantity: number
          variant_id: string
        }
        Update: {
          order_id?: string
          quantity?: number
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "stock_reservations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stock_reservations_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_order_note: {
        Args: { p_note: string; p_order_id: string }
        Returns: undefined
      }
      adjust_stock: {
        Args: { p_delta: number; p_variant_id: string }
        Returns: number
      }
      advance_order: {
        Args: {
          p_from: Database["public"]["Enums"]["order_status"]
          p_order_id: string
        }
        Returns: Database["public"]["Enums"]["order_status"]
      }
      best_sellers: {
        Args: { p_from: string; p_limit?: number; p_to: string }
        Returns: {
          name_en: string
          name_fr: string
          orders: number
          sales_xaf: number
          set_id: string
          size_label_en: string
          size_label_fr: string
          units: number
          variant_id: string
        }[]
      }
      cancel_order: {
        Args: { p_order_id: string; p_reason?: string }
        Returns: Database["public"]["Enums"]["order_status"]
      }
      check_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number }
        Returns: boolean
      }
      claim_emails: {
        Args: { p_lease_seconds?: number; p_limit?: number }
        Returns: {
          attempts: number
          claim_id: string | null
          created_at: string
          dedupe_key: string
          id: string
          last_error: string | null
          locale: string
          next_attempt_at: string
          order_id: string | null
          payload: NonNullable<Json>
          recipient: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["email_status"]
          template: Database["public"]["Enums"]["email_template"]
        }[]
        SetofOptions: {
          from: "*"
          to: "email_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      confirmed_orders_between: {
        Args: { p_from: string; p_to: string }
        Returns: {
          confirmed_at: string
          delivery_fee_xaf: number
          order_id: string
          subtotal_xaf: number
        }[]
      }
      create_order: {
        Args: {
          p_access_token_hash: string
          p_address: string
          p_customer_email?: string
          p_customer_name: string
          p_customer_note?: string
          p_customer_phone: string
          p_idempotency_key: string
          p_items: Json
          p_locale: string
          p_payment_method: Database["public"]["Enums"]["payment_method"]
          p_zone_id: string
        }
        Returns: {
          delivery_fee_xaf: number
          is_new: boolean
          order_id: string
          order_number: string
          order_status: Database["public"]["Enums"]["order_status"]
          subtotal_xaf: number
          total_xaf: number
        }[]
      }
      customer_list: {
        Args: {
          p_limit?: number
          p_offset?: number
          p_phone?: string
          p_q?: string
        }
        Returns: {
          bought_orders: number
          bought_xaf: number
          email: string
          first_order_at: string
          last_order_at: string
          name: string
          orders: number
          phone: string
          total: number
        }[]
      }
      finish_email: {
        Args: {
          p_claim: string
          p_error?: string
          p_id: string
          p_permanent?: boolean
        }
        Returns: boolean
      }
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      order_delivery_zones: { Args: { p_ids: string[] }; Returns: undefined }
      order_status_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          count: number
          status: Database["public"]["Enums"]["order_status"]
        }[]
      }
      resend_order_email: { Args: { p_email_id: string }; Returns: string }
      review_payment_proof: {
        Args: { p_approve: boolean; p_proof_id: string; p_reason?: string }
        Returns: Database["public"]["Enums"]["order_status"]
      }
      sales_series: {
        Args: { p_bucket: string; p_from: string; p_to: string }
        Returns: {
          bucket: string
          orders: number
          sales_xaf: number
        }[]
      }
      sales_totals: {
        Args: { p_from: string; p_to: string }
        Returns: {
          delivery_xaf: number
          orders: number
          sales_xaf: number
        }[]
      }
      save_delivery_zone: {
        Args: { p_zone: Json }
        Returns: {
          id: string
          updated_at: string
        }[]
      }
      save_payment_account: {
        Args: {
          p_account_name: string
          p_active: boolean
          p_actor: string
          p_locale?: string
          p_method: Database["public"]["Enums"]["payment_method"]
          p_number: string
          p_updated_at: string
        }
        Returns: {
          changed: boolean
          id: string
          updated_at: string
        }[]
      }
      save_product: {
        Args: { p_product: Json; p_variants: Json }
        Returns: {
          id: string
          updated_at: string
        }[]
      }
      save_service: {
        Args: { p_service: Json }
        Returns: {
          id: string
          updated_at: string
        }[]
      }
      save_set: {
        Args: { p_items: Json; p_set: Json }
        Returns: {
          id: string
          updated_at: string
        }[]
      }
      save_site_settings: {
        Args: {
          p_announcement_en: string
          p_announcement_fr: string
          p_order_email: string
          p_updated_at: string
          p_whatsapp_numbers: string[]
        }
        Returns: string
      }
      set_delivery_quote: {
        Args: { p_fee_xaf: number; p_order_id: string }
        Returns: Database["public"]["Enums"]["order_status"]
      }
      staff_names: {
        Args: { p_ids: string[] }
        Returns: {
          full_name: string
          id: string
        }[]
      }
      submit_payment_proof: {
        Args: {
          p_access_token_hash: string
          p_storage_path: string
          p_transaction_id: string
        }
        Returns: Database["public"]["Enums"]["order_status"]
      }
    }
    Enums: {
      delivery_mode: "fixed" | "quote"
      email_status: "queued" | "sending" | "sent" | "failed"
      email_template:
        | "order-received-clinic"
        | "order-received-customer"
        | "payment-proof-clinic"
        | "quote-ready"
        | "payment-confirmed"
        | "payment-rejected"
        | "order-status"
        | "payment-account-clinic"
      order_event_type:
        | "created"
        | "quote_set"
        | "proof_submitted"
        | "payment_approved"
        | "payment_rejected"
        | "status_changed"
        | "cancelled"
        | "note"
      order_status:
        | "new"
        | "awaiting_quote"
        | "awaiting_payment"
        | "payment_review"
        | "confirmed"
        | "preparing"
        | "out_for_delivery"
        | "delivered"
        | "cancelled"
      payment_method: "mtn_momo" | "orange_money" | "cash_on_delivery"
      proof_status: "pending" | "approved" | "rejected"
      publish_status: "draft" | "active" | "archived"
      service_category: "makeup" | "spa-massage" | "hair" | "nails"
      staff_role: "owner" | "staff"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      delivery_mode: ["fixed", "quote"],
      email_status: ["queued", "sending", "sent", "failed"],
      email_template: [
        "order-received-clinic",
        "order-received-customer",
        "payment-proof-clinic",
        "quote-ready",
        "payment-confirmed",
        "payment-rejected",
        "order-status",
        "payment-account-clinic",
      ],
      order_event_type: [
        "created",
        "quote_set",
        "proof_submitted",
        "payment_approved",
        "payment_rejected",
        "status_changed",
        "cancelled",
        "note",
      ],
      order_status: [
        "new",
        "awaiting_quote",
        "awaiting_payment",
        "payment_review",
        "confirmed",
        "preparing",
        "out_for_delivery",
        "delivered",
        "cancelled",
      ],
      payment_method: ["mtn_momo", "orange_money", "cash_on_delivery"],
      proof_status: ["pending", "approved", "rejected"],
      publish_status: ["draft", "active", "archived"],
      service_category: ["makeup", "spa-massage", "hair", "nails"],
      staff_role: ["owner", "staff"],
    },
  },
} as const
