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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      ai_request_log: {
        Row: {
          created_at: string
          id: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
          workspace_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_request_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_request_log_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      artisans: {
        Row: {
          active: boolean
          email: string | null
          id: string
          name: string
          phone: string | null
          user_id: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          email?: string | null
          id?: string
          name: string
          phone?: string | null
          user_id?: string | null
          workspace_id: string
        }
        Update: {
          active?: boolean
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          user_id?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "artisans_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "artisans_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          address: string | null
          email: string | null
          id: string
          name: string
          phone: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          email?: string | null
          id?: string
          name: string
          phone?: string | null
          workspace_id: string
        }
        Update: {
          address?: string | null
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      detailed_quotes: {
        Row: {
          customer: string
          id: string
          issued_on: string
          issuer: string
          lines: NonNullable<Json>
          notes: string | null
          project_id: string
          reference: string
          status: string
          title: string
          total_ht: number
          total_ttc: number
          total_vat: number
          valid_until: string | null
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          customer?: string
          id?: string
          issued_on?: string
          issuer?: string
          lines?: NonNullable<Json>
          notes?: string | null
          project_id: string
          reference: string
          status?: string
          title: string
          total_ht?: number
          total_ttc?: number
          total_vat?: number
          valid_until?: string | null
          version?: number
          workspace_id: string
        }
        Update: {
          customer?: string
          id?: string
          issued_on?: string
          issuer?: string
          lines?: NonNullable<Json>
          notes?: string | null
          project_id?: string
          reference?: string
          status?: string
          title?: string
          total_ht?: number
          total_ttc?: number
          total_vat?: number
          valid_until?: string | null
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "detailed_quotes_workspace_id_project_id_fkey"
            columns: ["workspace_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      material_checklist_items: {
        Row: {
          checked: boolean
          created_at: string
          id: string
          label: string
          list_key: string
          quantity: string
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          checked?: boolean
          created_at?: string
          id?: string
          label: string
          list_key: string
          quantity?: string
          version?: number
          workspace_id: string
        }
        Update: {
          checked?: boolean
          created_at?: string
          id?: string
          label?: string
          list_key?: string
          quantity?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_checklist_items_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      material_requests: {
        Row: {
          author_id: string
          created_at: string
          id: string
          name: string
          notes: string | null
          project_id: string
          quantity: number
          status: string
          task_id: string
          unit: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          created_at?: string
          id?: string
          name: string
          notes?: string | null
          project_id: string
          quantity: number
          status?: string
          task_id: string
          unit: string
          workspace_id: string
        }
        Update: {
          author_id?: string
          created_at?: string
          id?: string
          name?: string
          notes?: string | null
          project_id?: string
          quantity?: number
          status?: string
          task_id?: string
          unit?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "material_requests_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "material_requests_workspace_id_project_id_task_id_fkey"
            columns: ["workspace_id", "project_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["workspace_id", "project_id", "id"]
          },
        ]
      }
      materials: {
        Row: {
          created_at: string
          expected_on: string | null
          id: string
          name: string
          needed_on: string | null
          notes: string | null
          ordered_on: string | null
          project_id: string
          quantity: number
          received_quantity: number
          reference: string | null
          status: string
          supplier: string | null
          task_id: string | null
          unit: string
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expected_on?: string | null
          id?: string
          name: string
          needed_on?: string | null
          notes?: string | null
          ordered_on?: string | null
          project_id: string
          quantity: number
          received_quantity?: number
          reference?: string | null
          status?: string
          supplier?: string | null
          task_id?: string | null
          unit?: string
          version?: number
          workspace_id: string
        }
        Update: {
          created_at?: string
          expected_on?: string | null
          id?: string
          name?: string
          needed_on?: string | null
          notes?: string | null
          ordered_on?: string | null
          project_id?: string
          quantity?: number
          received_quantity?: number
          reference?: string | null
          status?: string
          supplier?: string | null
          task_id?: string | null
          unit?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "materials_workspace_id_project_id_fkey"
            columns: ["workspace_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "materials_workspace_id_project_id_task_id_fkey"
            columns: ["workspace_id", "project_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["workspace_id", "project_id", "id"]
          },
        ]
      }
      memberships: {
        Row: {
          active: boolean
          role: string
          user_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          role: string
          user_id: string
          workspace_id: string
        }
        Update: {
          active?: boolean
          role?: string
          user_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "memberships_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      personal_todos: {
        Row: {
          assignee_artisan_id: string | null
          assignee_id: string | null
          created_at: string
          ends_at: string | null
          id: string
          is_done: boolean
          starts_at: string | null
          title: string
          user_id: string
          workspace_id: string | null
        }
        ComputedFields: never
        Insert: {
          assignee_artisan_id?: string | null
          assignee_id?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          is_done?: boolean
          starts_at?: string | null
          title: string
          user_id?: string
          workspace_id?: string | null
        }
        Update: {
          assignee_artisan_id?: string | null
          assignee_id?: string | null
          created_at?: string
          ends_at?: string | null
          id?: string
          is_done?: boolean
          starts_at?: string | null
          title?: string
          user_id?: string
          workspace_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "personal_todos_assignee_artisan_id_fkey"
            columns: ["assignee_artisan_id"]
            isOneToOne: false
            referencedRelation: "artisans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "personal_todos_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          full_name: string
          id: string
        }
        ComputedFields: never
        Insert: {
          full_name?: string
          id: string
        }
        Update: {
          full_name?: string
          id?: string
        }
        Relationships: []
      }
      project_finance: {
        Row: {
          amount: number
          created_at: string
          entry_date: string
          id: string
          kind: string
          label: string
          notes: string | null
          project_id: string
          reference: string | null
          status: string
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          entry_date?: string
          id?: string
          kind: string
          label: string
          notes?: string | null
          project_id: string
          reference?: string | null
          status?: string
          version?: number
          workspace_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          entry_date?: string
          id?: string
          kind?: string
          label?: string
          notes?: string | null
          project_id?: string
          reference?: string | null
          status?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_finance_workspace_id_project_id_fkey"
            columns: ["workspace_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      project_receptions: {
        Row: {
          id: string
          notes: string | null
          project_id: string
          status: string
          version: number
          visit_date: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          notes?: string | null
          project_id: string
          status?: string
          version?: number
          visit_date?: string
          workspace_id: string
        }
        Update: {
          id?: string
          notes?: string | null
          project_id?: string
          status?: string
          version?: number
          visit_date?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "project_receptions_workspace_id_project_id_fkey"
            columns: ["workspace_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      projects: {
        Row: {
          address: string | null
          client_id: string | null
          description: string | null
          id: string
          name: string
          status: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          client_id?: string | null
          description?: string | null
          id?: string
          name: string
          status?: string
          workspace_id: string
        }
        Update: {
          address?: string | null
          client_id?: string | null
          description?: string | null
          id?: string
          name?: string
          status?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_workspace_id_client_id_fkey"
            columns: ["workspace_id", "client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "projects_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      reception_gmail_connections: {
        Row: {
          connected_at: string
          email: string
          encrypted_refresh_token: string
          manager_id: string
        }
        ComputedFields: never
        Insert: {
          connected_at?: string
          email: string
          encrypted_refresh_token: string
          manager_id: string
        }
        Update: {
          connected_at?: string
          email?: string
          encrypted_refresh_token?: string
          manager_id?: string
        }
        Relationships: []
      }
      reception_manager_delivery: {
        Row: {
          accepted_at: string | null
          attempts: number
          created_at: string
          first_attempt_at: string | null
          id: string
          last_attempt_at: string | null
          lease: string | null
          manager_id: string
          provider_id: string | null
          reception_id: string
          recipient: string
          status: string
          transport: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          attempts?: number
          created_at?: string
          first_attempt_at?: string | null
          id?: string
          last_attempt_at?: string | null
          lease?: string | null
          manager_id: string
          provider_id?: string | null
          reception_id: string
          recipient: string
          status?: string
          transport?: string
          workspace_id: string
        }
        Update: {
          accepted_at?: string | null
          attempts?: number
          created_at?: string
          first_attempt_at?: string | null
          id?: string
          last_attempt_at?: string | null
          lease?: string | null
          manager_id?: string
          provider_id?: string | null
          reception_id?: string
          recipient?: string
          status?: string
          transport?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reception_manager_delivery_reception_id_fkey"
            columns: ["reception_id"]
            isOneToOne: true
            referencedRelation: "reception_signed_records"
            referencedColumns: ["reception_id"]
          },
          {
            foreignKeyName: "reception_manager_delivery_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      reception_reservations: {
        Row: {
          description: string | null
          due_date: string | null
          id: string
          photo_jpeg: string | null
          project_id: string
          reception_id: string
          resolved_at: string | null
          title: string
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          due_date?: string | null
          id?: string
          photo_jpeg?: string | null
          project_id: string
          reception_id: string
          resolved_at?: string | null
          title: string
          version?: number
          workspace_id: string
        }
        Update: {
          description?: string | null
          due_date?: string | null
          id?: string
          photo_jpeg?: string | null
          project_id?: string
          reception_id?: string
          resolved_at?: string | null
          title?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reception_reservations_workspace_id_project_id_reception_i_fkey"
            columns: ["workspace_id", "project_id", "reception_id"]
            isOneToOne: false
            referencedRelation: "project_receptions"
            referencedColumns: ["workspace_id", "project_id", "id"]
          },
        ]
      }
      reception_signed_records: {
        Row: {
          client_signature: NonNullable<Json>
          content_hash: string
          manager_signature: NonNullable<Json>
          outcome: string
          reception_id: string
          signatory_client: string
          signatory_manager: string
          signed_at: string
          signed_by: string
          snapshot: NonNullable<Json>
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          client_signature: NonNullable<Json>
          content_hash: string
          manager_signature: NonNullable<Json>
          outcome: string
          reception_id: string
          signatory_client: string
          signatory_manager: string
          signed_at?: string
          signed_by: string
          snapshot: NonNullable<Json>
          workspace_id: string
        }
        Update: {
          client_signature?: NonNullable<Json>
          content_hash?: string
          manager_signature?: NonNullable<Json>
          outcome?: string
          reception_id?: string
          signatory_client?: string
          signatory_manager?: string
          signed_at?: string
          signed_by?: string
          snapshot?: NonNullable<Json>
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reception_signed_records_reception_id_fkey"
            columns: ["reception_id"]
            isOneToOne: true
            referencedRelation: "project_receptions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reception_signed_records_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      task_dependencies: {
        Row: {
          predecessor_id: string
          successor_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          predecessor_id: string
          successor_id: string
          workspace_id: string
        }
        Update: {
          predecessor_id?: string
          successor_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_dependencies_workspace_id_predecessor_id_fkey"
            columns: ["workspace_id", "predecessor_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "task_dependencies_workspace_id_successor_id_fkey"
            columns: ["workspace_id", "successor_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      task_events: {
        Row: {
          actor_id: string | null
          created_at: string
          id: string
          new_values: Json | null
          old_values: Json | null
          task_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          created_at?: string
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          task_id: string
          workspace_id: string
        }
        Update: {
          actor_id?: string | null
          created_at?: string
          id?: string
          new_values?: Json | null
          old_values?: Json | null
          task_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_events_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_events_workspace_id_task_id_fkey"
            columns: ["workspace_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      task_quality_checks: {
        Row: {
          check_index: number
          checked_at: string
          checked_by: string
          task_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          check_index: number
          checked_at?: string
          checked_by: string
          task_id: string
          workspace_id: string
        }
        Update: {
          check_index?: number
          checked_at?: string
          checked_by?: string
          task_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_quality_checks_checked_by_fkey"
            columns: ["checked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_quality_checks_workspace_id_task_id_fkey"
            columns: ["workspace_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      task_reports: {
        Row: {
          author_id: string
          body: string
          created_at: string
          id: string
          task_id: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          id?: string
          task_id: string
          workspace_id: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          id?: string
          task_id?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_reports_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_reports_workspace_id_task_id_fkey"
            columns: ["workspace_id", "task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      task_templates: {
        Row: {
          active: boolean
          category: string
          description: string | null
          id: string
          minutes_per_unit: number
          name: string
          procedure_steps: NonNullable<Json>
          quality_checks: string[]
          tools: string[]
          unit: string
          version: number
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category: string
          description?: string | null
          id?: string
          minutes_per_unit: number
          name: string
          procedure_steps?: NonNullable<Json>
          quality_checks?: string[]
          tools?: string[]
          unit: string
          version?: number
          workspace_id: string
        }
        Update: {
          active?: boolean
          category?: string
          description?: string | null
          id?: string
          minutes_per_unit?: number
          name?: string
          procedure_steps?: NonNullable<Json>
          quality_checks?: string[]
          tools?: string[]
          unit?: string
          version?: number
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_templates_workspace_id_fkey"
            columns: ["workspace_id"]
            isOneToOne: false
            referencedRelation: "workspaces"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          artisan_id: string | null
          crew_size: number
          description: string | null
          end_date: string | null
          estimated_minutes: number | null
          id: string
          priority: string
          project_id: string
          start_date: string | null
          status: string
          technical_snapshot: Json | null
          template_id: string | null
          title: string
          validated_at: string | null
          validated_by: string | null
          version: number
          wait_hours: number
          work_quantity: number | null
          work_unit: string | null
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          artisan_id?: string | null
          crew_size?: number
          description?: string | null
          end_date?: string | null
          estimated_minutes?: number | null
          id?: string
          priority?: string
          project_id: string
          start_date?: string | null
          status?: string
          technical_snapshot?: Json | null
          template_id?: string | null
          title: string
          validated_at?: string | null
          validated_by?: string | null
          version?: number
          wait_hours?: number
          work_quantity?: number | null
          work_unit?: string | null
          workspace_id: string
        }
        Update: {
          artisan_id?: string | null
          crew_size?: number
          description?: string | null
          end_date?: string | null
          estimated_minutes?: number | null
          id?: string
          priority?: string
          project_id?: string
          start_date?: string | null
          status?: string
          technical_snapshot?: Json | null
          template_id?: string | null
          title?: string
          validated_at?: string | null
          validated_by?: string | null
          version?: number
          wait_hours?: number
          work_quantity?: number | null
          work_unit?: string | null
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_validated_by_fkey"
            columns: ["validated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_workspace_id_artisan_id_fkey"
            columns: ["workspace_id", "artisan_id"]
            isOneToOne: false
            referencedRelation: "artisans"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "tasks_workspace_id_project_id_fkey"
            columns: ["workspace_id", "project_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["workspace_id", "id"]
          },
          {
            foreignKeyName: "tasks_workspace_id_template_id_fkey"
            columns: ["workspace_id", "template_id"]
            isOneToOne: false
            referencedRelation: "task_templates"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      template_materials: {
        Row: {
          coefficient: number
          id: string
          name: string
          reference: string | null
          round_up: boolean
          supplier: string | null
          template_id: string
          unit: string
          workspace_id: string
        }
        ComputedFields: never
        Insert: {
          coefficient: number
          id?: string
          name: string
          reference?: string | null
          round_up?: boolean
          supplier?: string | null
          template_id: string
          unit: string
          workspace_id: string
        }
        Update: {
          coefficient?: number
          id?: string
          name?: string
          reference?: string | null
          round_up?: boolean
          supplier?: string | null
          template_id?: string
          unit?: string
          workspace_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "template_materials_workspace_id_template_id_fkey"
            columns: ["workspace_id", "template_id"]
            isOneToOne: false
            referencedRelation: "task_templates"
            referencedColumns: ["workspace_id", "id"]
          },
        ]
      }
      workspaces: {
        Row: {
          address: string | null
          email: string | null
          id: string
          name: string
          phone: string | null
          registration: string | null
          settings_version: number
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          email?: string | null
          id?: string
          name: string
          phone?: string | null
          registration?: string | null
          settings_version?: number
        }
        Update: {
          address?: string | null
          email?: string | null
          id?: string
          name?: string
          phone?: string | null
          registration?: string | null
          settings_version?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_artisan_invite_token: {
        Args: { p_token: string }
        Returns: string
      }
      accept_artisan_invites: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      apply_voice_plan: {
        Args: { p_plan: Json; p_request: string; p_workspace: string }
        Returns: Json
      }
      artisan_advance_task: {
        Args: {
          p_status: string
          p_task: string
          p_version: number
          p_workspace: string
        }
        Returns: undefined
      }
      artisan_invite_link: {
        Args: { p_artisan: string; p_workspace: string }
        Returns: string
      }
      cancel_artisan_invite: {
        Args: { p_artisan: string; p_workspace: string }
        Returns: undefined
      }
      claim_reception_gmail: {
        Args: {
          p_expected_recipient: string
          p_manager: string
          p_reception: string
        }
        Returns: {
          destination: string
          job_id: string
          job_lease: string
        }[]
      }
      claim_reception_manager_email: {
        Args: {
          p_expected_recipient: string
          p_manager: string
          p_reception: string
        }
        Returns: {
          destination: string
          job_id: string
          job_lease: string
        }[]
      }
      create_ai_plan: {
        Args: { p_project: string; p_rows: Json; p_workspace: string }
        Returns: number
      }
      create_invited_artisan: {
        Args: {
          p_email: string
          p_name: string
          p_role: string
          p_workspace: string
        }
        Returns: string
      }
      close_received_project: {
        Args: { p_reception: string; p_workspace: string }
        Returns: string
      }
      create_invited_collaborator: {
        Args: {
          p_email: string
          p_name: string
          p_phone: string
          p_role: string
          p_workspace: string
        }
        Returns: string
      }
      create_project_plan: {
        Args: {
          p_address: string
          p_client: string
          p_description: string
          p_name: string
          p_new_client_email: string
          p_new_client_name: string
          p_new_client_phone: string
          p_tasks: Json
          p_workspace: string
        }
        Returns: string
      }
      create_typed_task: {
        Args: {
          p_artisan: string
          p_description: string
          p_end: string
          p_generate: boolean
          p_priority: string
          p_project: string
          p_quantity: number
          p_start: string
          p_template: string
          p_template_version: number
          p_title: string
          p_workspace: string
        }
        Returns: string
      }
      create_typed_task_v2: {
        Args: {
          p_artisan: string
          p_crew: number
          p_description: string
          p_end: string
          p_generate: boolean
          p_hours: number
          p_priority: string
          p_project: string
          p_quantity: number
          p_start: string
          p_template: string
          p_template_version: number
          p_title: string
          p_wait: number
          p_workspace: string
        }
        Returns: string
      }
      decide_material_request: {
        Args: { p_approve: boolean; p_id: string; p_workspace: string }
        Returns: undefined
      }
      edit_artisan: {
        Args: {
          p_active: boolean
          p_artisan: string
          p_email: string
          p_manager: boolean
          p_name: string
          p_phone: string
          p_workspace: string
        }
        Returns: undefined
      }
      finish_reception_manager_email: {
        Args: {
          p_job: string
          p_lease: string
          p_provider: string
          p_status: string
        }
        Returns: boolean
      }
      independent_task_team: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          has_access: boolean
          kind: string
          role: string
          target_id: string
          user_id: string
          workspace_id: string
          workspace_name: string
        }[]
      }
      independent_task_teammates: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          role: string
          user_id: string
          workspace_id: string
          workspace_name: string
        }[]
      }
      is_independent_task_card_recipient: {
        Args: { p_card: string; p_creator: string; p_workspace: string }
        Returns: boolean
      }
      is_independent_task_recipient: {
        Args: { p_creator: string; p_recipient: string; p_workspace: string }
        Returns: boolean
      }
      list_artisan_invite_status: {
        Args: { p_workspace: string }
        Returns: {
          artisan_id: string
          expires_at: string
          role: string
          status: string
        }[]
      }
      list_artisan_invites: {
        Args: { p_workspace: string }
        Returns: {
          artisan_id: string
          expires_at: string
          role: string
        }[]
      }
      open_project_reception: {
        Args: { p_project: string; p_workspace: string }
        Returns: string
      }
      prepare_artisan_invite: {
        Args: { p_artisan: string; p_role: string; p_workspace: string }
        Returns: undefined
      }
      reception_signing_preview: {
        Args: { p_reception: string }
        Returns: Json
      }
      reception_strokes_valid: { Args: { strokes: Json }; Returns: boolean }
      record_reception_signature: {
        Args: {
          p_client: string
          p_client_strokes: Json
          p_consent: boolean
          p_hash: string
          p_manager: string
          p_manager_strokes: Json
          p_outcome: string
          p_reception: string
        }
        Returns: string
      }
      reserve_ai_request: { Args: { p_workspace: string }; Returns: undefined }
      reserve_translation: { Args: { p_workspace: string }; Returns: undefined }
      save_independent_task: {
        Args: {
          p_assignee: string
          p_end: string
          p_id: string
          p_start: string
          p_title: string
          p_workspace: string
        }
        Returns: string
      }
      save_independent_team_task: {
        Args: {
          p_end: string
          p_id: string
          p_kind: string
          p_start: string
          p_target: string
          p_title: string
          p_workspace: string
        }
        Returns: string
      }
      save_project_with_client: {
        Args: {
          p_address: string
          p_client: string
          p_description: string
          p_name: string
          p_new_client_email: string
          p_new_client_name: string
          p_new_client_phone: string
          p_project: string
          p_status: string
          p_workspace: string
        }
        Returns: string
      }
      save_task_planning: {
        Args: {
          p_end: string
          p_predecessors: string[]
          p_start: string
          p_task: string
          p_version: number
          p_workspace: string
        }
        Returns: undefined
      }
      save_task_template: {
        Args: {
          p_active: boolean
          p_category: string
          p_description: string
          p_id: string
          p_materials: Json
          p_minutes: number
          p_name: string
          p_unit: string
          p_version: number
          p_workspace: string
        }
        Returns: string
      }
      save_template_technical: {
        Args: {
          p_checks: string[]
          p_id: string
          p_steps: Json
          p_tools: string[]
          p_version: number
          p_workspace: string
        }
        Returns: undefined
      }
      sign_reception_queue_gmail: {
        Args: {
          p_client: string
          p_client_strokes: Json
          p_consent: boolean
          p_expected_manager_email: string
          p_hash: string
          p_manager: string
          p_manager_strokes: Json
          p_outcome: string
          p_reception: string
        }
        Returns: string
      }
      sign_reception_queue_manager_email: {
        Args: {
          p_client: string
          p_client_strokes: Json
          p_consent: boolean
          p_expected_manager_email: string
          p_hash: string
          p_manager: string
          p_manager_strokes: Json
          p_outcome: string
          p_reception: string
        }
        Returns: string
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
