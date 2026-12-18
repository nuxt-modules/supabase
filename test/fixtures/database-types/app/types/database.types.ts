export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12.2.3 (519615d)'
  }
  public: {
    Tables: {
      todos: {
        Row: {
          done: boolean
          id: number
          title: string
        }
        Insert: {
          done?: boolean
          id?: number
          title: string
        }
        Update: {
          done?: boolean
          id?: number
          title?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}
