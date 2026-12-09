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
  public: {
    Tables: {
      campanhas: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      clientes: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      config: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      conteudos: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      custos_producao: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      ideias: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      insumos: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      lancamentos: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      marca: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      metas: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      movimentos: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      pedidos: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      producao: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      produtos: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      projetos: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      receitas: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      recorrentes: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      tarefas: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      vendas_ifood: {
        Row: {
          atualizado_em: string
          criado_em: string
          dados: NonNullable<Json>
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Update: {
          atualizado_em?: string
          criado_em?: string
          dados?: NonNullable<Json>
          id?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      salvar_lote: { Args: { limpar?: boolean; ops: Json }; Returns: undefined }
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
