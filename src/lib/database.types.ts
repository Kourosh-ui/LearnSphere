// Generated from the applied PostgreSQL migrations. For a linked instance, use npm run db:types.
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json | undefined }
export type Database = {
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          id: string
          admin_id: string
          action: string
          entity_type: string
          entity_id: string | null
          metadata: Json
          created_at: string
        }
        Insert: {
          id?: string
          admin_id: string
          action: string
          entity_type: string
          entity_id?: string | null
          metadata?: Json
          created_at?: string
        }
        Update: {
          id?: string
          admin_id?: string
          action?: string
          entity_type?: string
          entity_id?: string | null
          metadata?: Json
          created_at?: string
        }
        Relationships: [
          { foreignKeyName: "admin_audit_logs_admin_id_fkey"; columns: ["admin_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      cart_items: {
        Row: {
          id: string
          cart_id: string
          course_id: string
          created_at: string
        }
        Insert: {
          id?: string
          cart_id: string
          course_id: string
          created_at?: string
        }
        Update: {
          id?: string
          cart_id?: string
          course_id?: string
          created_at?: string
        }
        Relationships: [
          { foreignKeyName: "cart_items_cart_id_fkey"; columns: ["cart_id"]; isOneToOne: false; referencedRelation: "carts"; referencedColumns: ["id"] },
          { foreignKeyName: "cart_items_course_id_fkey"; columns: ["course_id"]; isOneToOne: false; referencedRelation: "courses"; referencedColumns: ["id"] },
        ]
      }
      carts: {
        Row: {
          id: string
          user_id: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "carts_user_id_fkey"; columns: ["user_id"]; isOneToOne: true; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      categories: {
        Row: {
          id: string
          name: string
          slug: string
          description: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          description?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          description?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      certificates: {
        Row: {
          id: string
          enrollment_id: string
          certificate_code: string
          student_name: string
          course_title: string
          issued_at: string
          file_path: string | null
        }
        Insert: {
          id?: string
          enrollment_id: string
          certificate_code?: string
          student_name: string
          course_title: string
          issued_at?: string
          file_path?: string | null
        }
        Update: {
          id?: string
          enrollment_id?: string
          certificate_code?: string
          student_name?: string
          course_title?: string
          issued_at?: string
          file_path?: string | null
        }
        Relationships: [
          { foreignKeyName: "certificates_enrollment_id_fkey"; columns: ["enrollment_id"]; isOneToOne: true; referencedRelation: "enrollments"; referencedColumns: ["id"] },
        ]
      }
      course_reviews: {
        Row: {
          id: string
          course_id: string
          student_id: string
          rating: number
          review_text: string
          hidden: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          course_id: string
          student_id: string
          rating: number
          review_text: string
          hidden?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          course_id?: string
          student_id?: string
          rating?: number
          review_text?: string
          hidden?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "course_reviews_course_id_fkey"; columns: ["course_id"]; isOneToOne: false; referencedRelation: "courses"; referencedColumns: ["id"] },
          { foreignKeyName: "course_reviews_student_id_fkey"; columns: ["student_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      course_sections: {
        Row: {
          id: string
          version_id: string
          title: string
          description: string
          position: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          version_id: string
          title: string
          description?: string
          position: number
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          version_id?: string
          title?: string
          description?: string
          position?: number
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "course_sections_version_id_fkey"; columns: ["version_id"]; isOneToOne: false; referencedRelation: "course_versions"; referencedColumns: ["id"] },
        ]
      }
      course_versions: {
        Row: {
          id: string
          course_id: string
          title: string
          description: string
          thumbnail_path: string | null
          difficulty_level: Database["public"]["Enums"]["difficulty"]
          language: string
          category_id: string | null
          price_amount: number
          currency: string
          learning_outcomes: string[]
          requirements: string[]
          sealed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          course_id: string
          title: string
          description?: string
          thumbnail_path?: string | null
          difficulty_level?: Database["public"]["Enums"]["difficulty"]
          language?: string
          category_id?: string | null
          price_amount?: number
          currency?: string
          learning_outcomes?: string[]
          requirements?: string[]
          sealed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          course_id?: string
          title?: string
          description?: string
          thumbnail_path?: string | null
          difficulty_level?: Database["public"]["Enums"]["difficulty"]
          language?: string
          category_id?: string | null
          price_amount?: number
          currency?: string
          learning_outcomes?: string[]
          requirements?: string[]
          sealed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "course_versions_course_id_fkey"; columns: ["course_id"]; isOneToOne: false; referencedRelation: "courses"; referencedColumns: ["id"] },
          { foreignKeyName: "course_versions_category_id_fkey"; columns: ["category_id"]; isOneToOne: false; referencedRelation: "categories"; referencedColumns: ["id"] },
        ]
      }
      courses: {
        Row: {
          id: string
          instructor_id: string
          slug: string
          status: Database["public"]["Enums"]["course_status"]
          working_version_id: string | null
          published_version_id: string | null
          review_feedback: string | null
          reviewed_by: string | null
          submitted_at: string | null
          published_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          instructor_id: string
          slug: string
          status?: Database["public"]["Enums"]["course_status"]
          working_version_id?: string | null
          published_version_id?: string | null
          review_feedback?: string | null
          reviewed_by?: string | null
          submitted_at?: string | null
          published_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          instructor_id?: string
          slug?: string
          status?: Database["public"]["Enums"]["course_status"]
          working_version_id?: string | null
          published_version_id?: string | null
          review_feedback?: string | null
          reviewed_by?: string | null
          submitted_at?: string | null
          published_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "courses_instructor_id_fkey"; columns: ["instructor_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "courses_reviewed_by_fkey"; columns: ["reviewed_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "courses_working_version_id_id_fkey"; columns: ["working_version_id","id"]; isOneToOne: false; referencedRelation: "course_versions"; referencedColumns: ["id","course_id"] },
          { foreignKeyName: "courses_published_version_id_id_fkey"; columns: ["published_version_id","id"]; isOneToOne: false; referencedRelation: "course_versions"; referencedColumns: ["id","course_id"] },
        ]
      }
      enrollments: {
        Row: {
          id: string
          student_id: string
          course_id: string
          version_id: string
          order_item_id: string | null
          status: Database["public"]["Enums"]["enrollment_status"]
          enrolled_at: string
          completed_at: string | null
          revoked_at: string | null
        }
        Insert: {
          id?: string
          student_id: string
          course_id: string
          version_id: string
          order_item_id?: string | null
          status?: Database["public"]["Enums"]["enrollment_status"]
          enrolled_at?: string
          completed_at?: string | null
          revoked_at?: string | null
        }
        Update: {
          id?: string
          student_id?: string
          course_id?: string
          version_id?: string
          order_item_id?: string | null
          status?: Database["public"]["Enums"]["enrollment_status"]
          enrolled_at?: string
          completed_at?: string | null
          revoked_at?: string | null
        }
        Relationships: [
          { foreignKeyName: "enrollments_student_id_fkey"; columns: ["student_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
          { foreignKeyName: "enrollments_version_id_course_id_fkey"; columns: ["version_id","course_id"]; isOneToOne: false; referencedRelation: "course_versions"; referencedColumns: ["id","course_id"] },
          { foreignKeyName: "enrollments_order_item_id_course_id_version_id_fkey"; columns: ["order_item_id","course_id","version_id"]; isOneToOne: false; referencedRelation: "order_items"; referencedColumns: ["id","course_id","version_id"] },
        ]
      }
      lesson_progress: {
        Row: {
          id: string
          enrollment_id: string
          lesson_id: string
          version_id: string
          last_position_seconds: number
          completed_at: string | null
          updated_at: string
        }
        Insert: {
          id?: string
          enrollment_id: string
          lesson_id: string
          version_id: string
          last_position_seconds?: number
          completed_at?: string | null
          updated_at?: string
        }
        Update: {
          id?: string
          enrollment_id?: string
          lesson_id?: string
          version_id?: string
          last_position_seconds?: number
          completed_at?: string | null
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "lesson_progress_enrollment_id_version_id_fkey"; columns: ["enrollment_id","version_id"]; isOneToOne: false; referencedRelation: "enrollments"; referencedColumns: ["id","version_id"] },
          { foreignKeyName: "lesson_progress_lesson_id_version_id_fkey"; columns: ["lesson_id","version_id"]; isOneToOne: false; referencedRelation: "lessons"; referencedColumns: ["id","version_id"] },
        ]
      }
      lesson_resources: {
        Row: {
          id: string
          lesson_id: string
          file_name: string
          file_path: string
          file_type: string
          file_size: number
          created_at: string
        }
        Insert: {
          id?: string
          lesson_id: string
          file_name: string
          file_path: string
          file_type: string
          file_size: number
          created_at?: string
        }
        Update: {
          id?: string
          lesson_id?: string
          file_name?: string
          file_path?: string
          file_type?: string
          file_size?: number
          created_at?: string
        }
        Relationships: [
          { foreignKeyName: "lesson_resources_lesson_id_fkey"; columns: ["lesson_id"]; isOneToOne: false; referencedRelation: "lessons"; referencedColumns: ["id"] },
        ]
      }
      lessons: {
        Row: {
          id: string
          section_id: string
          version_id: string
          title: string
          description: string
          lesson_type: Database["public"]["Enums"]["lesson_type"]
          content: string
          video_path: string | null
          duration_seconds: number
          position: number
          is_preview: boolean
          is_required: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          section_id: string
          version_id: string
          title: string
          description?: string
          lesson_type: Database["public"]["Enums"]["lesson_type"]
          content?: string
          video_path?: string | null
          duration_seconds?: number
          position: number
          is_preview?: boolean
          is_required?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          section_id?: string
          version_id?: string
          title?: string
          description?: string
          lesson_type?: Database["public"]["Enums"]["lesson_type"]
          content?: string
          video_path?: string | null
          duration_seconds?: number
          position?: number
          is_preview?: boolean
          is_required?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "lessons_section_id_version_id_fkey"; columns: ["section_id","version_id"]; isOneToOne: false; referencedRelation: "course_sections"; referencedColumns: ["id","version_id"] },
        ]
      }
      order_items: {
        Row: {
          id: string
          order_id: string
          course_id: string
          version_id: string
          course_title_snapshot: string
          unit_price_amount: number
          currency: string
          created_at: string
        }
        Insert: {
          id?: string
          order_id: string
          course_id: string
          version_id: string
          course_title_snapshot: string
          unit_price_amount: number
          currency: string
          created_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          course_id?: string
          version_id?: string
          course_title_snapshot?: string
          unit_price_amount?: number
          currency?: string
          created_at?: string
        }
        Relationships: [
          { foreignKeyName: "order_items_order_id_fkey"; columns: ["order_id"]; isOneToOne: false; referencedRelation: "orders"; referencedColumns: ["id"] },
          { foreignKeyName: "order_items_version_id_course_id_fkey"; columns: ["version_id","course_id"]; isOneToOne: false; referencedRelation: "course_versions"; referencedColumns: ["id","course_id"] },
        ]
      }
      orders: {
        Row: {
          id: string
          buyer_id: string
          total_amount: number
          currency: string
          status: Database["public"]["Enums"]["order_status"]
          expires_at: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          buyer_id: string
          total_amount: number
          currency: string
          status?: Database["public"]["Enums"]["order_status"]
          expires_at: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          buyer_id?: string
          total_amount?: number
          currency?: string
          status?: Database["public"]["Enums"]["order_status"]
          expires_at?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "orders_buyer_id_fkey"; columns: ["buyer_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      payments: {
        Row: {
          id: string
          order_id: string
          stripe_checkout_session_id: string | null
          stripe_payment_intent_id: string | null
          stripe_refund_id: string | null
          amount: number
          refunded_amount: number
          refund_requested_at: string | null
          refund_requested_by: string | null
          currency: string
          status: Database["public"]["Enums"]["order_status"]
          paid_at: string | null
          refunded_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          order_id: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_refund_id?: string | null
          amount: number
          refunded_amount?: number
          refund_requested_at?: string | null
          refund_requested_by?: string | null
          currency: string
          status?: Database["public"]["Enums"]["order_status"]
          paid_at?: string | null
          refunded_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          order_id?: string
          stripe_checkout_session_id?: string | null
          stripe_payment_intent_id?: string | null
          stripe_refund_id?: string | null
          amount?: number
          refunded_amount?: number
          refund_requested_at?: string | null
          refund_requested_by?: string | null
          currency?: string
          status?: Database["public"]["Enums"]["order_status"]
          paid_at?: string | null
          refunded_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "payments_order_id_fkey"; columns: ["order_id"]; isOneToOne: true; referencedRelation: "orders"; referencedColumns: ["id"] },
          { foreignKeyName: "payments_refund_requested_by_fkey"; columns: ["refund_requested_by"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
      profiles: {
        Row: {
          id: string
          full_name: string
          avatar_path: string | null
          bio: string
          suspended_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          full_name: string
          avatar_path?: string | null
          bio?: string
          suspended_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          full_name?: string
          avatar_path?: string | null
          bio?: string
          suspended_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      question_answer_keys: {
        Row: {
          question_id: string
          correct_option_ids: string[]
          created_at: string
        }
        Insert: {
          question_id: string
          correct_option_ids: string[]
          created_at?: string
        }
        Update: {
          question_id?: string
          correct_option_ids?: string[]
          created_at?: string
        }
        Relationships: [
          { foreignKeyName: "question_answer_keys_question_id_fkey"; columns: ["question_id"]; isOneToOne: true; referencedRelation: "questions"; referencedColumns: ["id"] },
        ]
      }
      question_options: {
        Row: {
          id: string
          question_id: string
          option_text: string
          position: number
        }
        Insert: {
          id?: string
          question_id: string
          option_text: string
          position: number
        }
        Update: {
          id?: string
          question_id?: string
          option_text?: string
          position?: number
        }
        Relationships: [
          { foreignKeyName: "question_options_question_id_fkey"; columns: ["question_id"]; isOneToOne: false; referencedRelation: "questions"; referencedColumns: ["id"] },
        ]
      }
      questions: {
        Row: {
          id: string
          quiz_id: string
          question_text: string
          question_type: Database["public"]["Enums"]["question_type"]
          points: number
          position: number
          created_at: string
        }
        Insert: {
          id?: string
          quiz_id: string
          question_text: string
          question_type: Database["public"]["Enums"]["question_type"]
          points?: number
          position: number
          created_at?: string
        }
        Update: {
          id?: string
          quiz_id?: string
          question_text?: string
          question_type?: Database["public"]["Enums"]["question_type"]
          points?: number
          position?: number
          created_at?: string
        }
        Relationships: [
          { foreignKeyName: "questions_quiz_id_fkey"; columns: ["quiz_id"]; isOneToOne: false; referencedRelation: "quizzes"; referencedColumns: ["id"] },
        ]
      }
      quiz_attempt_answers: {
        Row: {
          id: string
          attempt_id: string
          question_id: string
          submitted_option_ids: string[]
          awarded_points: number
          created_at: string
        }
        Insert: {
          id?: string
          attempt_id: string
          question_id: string
          submitted_option_ids: string[]
          awarded_points: number
          created_at?: string
        }
        Update: {
          id?: string
          attempt_id?: string
          question_id?: string
          submitted_option_ids?: string[]
          awarded_points?: number
          created_at?: string
        }
        Relationships: [
          { foreignKeyName: "quiz_attempt_answers_attempt_id_fkey"; columns: ["attempt_id"]; isOneToOne: false; referencedRelation: "quiz_attempts"; referencedColumns: ["id"] },
          { foreignKeyName: "quiz_attempt_answers_question_id_fkey"; columns: ["question_id"]; isOneToOne: false; referencedRelation: "questions"; referencedColumns: ["id"] },
        ]
      }
      quiz_attempts: {
        Row: {
          id: string
          quiz_id: string
          enrollment_id: string
          version_id: string
          attempt_number: number
          score: number
          maximum_score: number
          passed: boolean
          started_at: string
          submitted_at: string
          created_at: string
        }
        Insert: {
          id?: string
          quiz_id: string
          enrollment_id: string
          version_id: string
          attempt_number: number
          score: number
          maximum_score: number
          passed: boolean
          started_at?: string
          submitted_at?: string
          created_at?: string
        }
        Update: {
          id?: string
          quiz_id?: string
          enrollment_id?: string
          version_id?: string
          attempt_number?: number
          score?: number
          maximum_score?: number
          passed?: boolean
          started_at?: string
          submitted_at?: string
          created_at?: string
        }
        Relationships: [
          { foreignKeyName: "quiz_attempts_quiz_id_version_id_fkey"; columns: ["quiz_id","version_id"]; isOneToOne: false; referencedRelation: "quizzes"; referencedColumns: ["id","version_id"] },
          { foreignKeyName: "quiz_attempts_enrollment_id_version_id_fkey"; columns: ["enrollment_id","version_id"]; isOneToOne: false; referencedRelation: "enrollments"; referencedColumns: ["id","version_id"] },
        ]
      }
      quizzes: {
        Row: {
          id: string
          version_id: string
          lesson_id: string
          title: string
          description: string
          passing_percentage: number
          attempts_allowed: number
          time_limit_seconds: number | null
          is_final_assessment: boolean
          is_published: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          version_id: string
          lesson_id: string
          title: string
          description?: string
          passing_percentage?: number
          attempts_allowed?: number
          time_limit_seconds?: number | null
          is_final_assessment?: boolean
          is_published?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          version_id?: string
          lesson_id?: string
          title?: string
          description?: string
          passing_percentage?: number
          attempts_allowed?: number
          time_limit_seconds?: number | null
          is_final_assessment?: boolean
          is_published?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          { foreignKeyName: "quizzes_version_id_fkey"; columns: ["version_id"]; isOneToOne: false; referencedRelation: "course_versions"; referencedColumns: ["id"] },
          { foreignKeyName: "quizzes_lesson_id_version_id_fkey"; columns: ["lesson_id","version_id"]; isOneToOne: false; referencedRelation: "lessons"; referencedColumns: ["id","version_id"] },
        ]
      }
      stripe_webhook_events: {
        Row: {
          event_id: string
          event_type: string
          processing_status: string
          processed_at: string
          created_at: string
        }
        Insert: {
          event_id: string
          event_type: string
          processing_status: string
          processed_at?: string
          created_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string
          processing_status?: string
          processed_at?: string
          created_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          user_id: string
          role: Database["public"]["Enums"]["app_role"]
          created_at: string
        }
        Insert: {
          user_id: string
          role: Database["public"]["Enums"]["app_role"]
          created_at?: string
        }
        Update: {
          user_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          created_at?: string
        }
        Relationships: [
          { foreignKeyName: "user_roles_user_id_fkey"; columns: ["user_id"]; isOneToOne: false; referencedRelation: "profiles"; referencedColumns: ["id"] },
        ]
      }
    }
    Views: Record<never, never>
    Functions: {
      abandon_checkout: {
        Args: {
          p_order: string
          p_buyer: string
        }
        Returns: undefined
      }
      admin_operation: {
        Args: {
          p_op: string
          p_id?: string | null
          p_data?: Json | null
        }
        Returns: undefined
      }
      admin_users: {
        Args: {
          p_query?: string | null
          p_role?: string | null
          p_page?: number | null
        }
        Returns: Json
      }
      attach_media: {
        Args: {
          p_actor: string
          p_course: string
          p_version: string
          p_lesson: string
          p_bucket: string
          p_path: string
          p_name: string
          p_type: string
          p_size: number
        }
        Returns: undefined
      }
      author_course: {
        Args: {
          p_course: string
        }
        Returns: Json
      }
      author_courses: {
        Args: {
          p_area: string
        }
        Returns: Json
      }
      begin_checkout: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      bind_checkout: {
        Args: {
          p_order: string
          p_session: string
        }
        Returns: undefined
      }
      catalogue: {
        Args: {
          p_query?: string | null
          p_category?: string | null
          p_level?: string | null
          p_price?: string | null
          p_sort?: string | null
          p_page?: number | null
          p_size?: number | null
        }
        Returns: Json
      }
      change_cart: {
        Args: {
          p_course: string
          p_add: boolean
        }
        Returns: undefined
      }
      course_public: {
        Args: {
          p_slug: string
        }
        Returns: Json
      }
      create_course: {
        Args: {
          p_title: string
          p_currency: string
        }
        Returns: string
      }
      dashboard_stats: {
        Args: {
          p_kind: string
        }
        Returns: Json
      }
      platform_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      request_refund: {
        Args: {
          p_order: string
        }
        Returns: string
      }
      save_course: {
        Args: {
          p_course: string
          p_op: string
          p_data?: Json | null
        }
        Returns: string
      }
      save_progress: {
        Args: {
          p_lesson: string
          p_position?: number | null
          p_complete?: boolean | null
        }
        Returns: boolean
      }
      stripe_event: {
        Args: {
          p_event: string
          p_type: string
          p_state: string
          p_order?: string | null
          p_session?: string | null
          p_intent?: string | null
          p_amount?: number | null
          p_currency?: string | null
          p_refund_amount?: number | null
        }
        Returns: undefined
      }
      student_courses: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      submit_quiz: {
        Args: {
          p_quiz: string
          p_answers: Json
        }
        Returns: Json
      }
      verify_certificate: {
        Args: {
          p_code: string
        }
        Returns: Json
      }
      write_review: {
        Args: {
          p_course: string
          p_rating: number
          p_text: string
        }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "student" | "instructor" | "admin"
      course_status: "draft" | "pending_review" | "published" | "rejected" | "archived"
      difficulty: "beginner" | "intermediate" | "advanced" | "all_levels"
      enrollment_status: "active" | "completed" | "revoked"
      lesson_type: "video" | "text" | "resource" | "quiz"
      order_status: "pending" | "paid" | "failed" | "cancelled" | "partially_refunded" | "refunded"
      question_type: "single_choice" | "multiple_choice" | "true_false"
    }
    CompositeTypes: Record<never, never>
  }
}
