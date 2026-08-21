import type { ChatTab, FileStatus, MessageRole } from "./types";
import type { RagTurnMetadata } from "./rag-confidence";

export interface Database {
  public: {
    Tables: {
      workspaces: {
        Row: {
          id: string;
          name: string;
          pinecone_namespace: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name?: string;
          pinecone_namespace?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["workspaces"]["Insert"]>;
        Relationships: [];
      };
      chat_sessions: {
        Row: {
          id: string;
          workspace_id?: string;
          tab: ChatTab;
          title: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          workspace_id?: string;
          tab: ChatTab;
          title?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["chat_sessions"]["Insert"]>;
        Relationships: [];
      };
      chat_messages: {
        Row: {
          id: string;
          session_id: string;
          role: MessageRole;
          content: string;
          created_at: string;
          rag_metadata: RagTurnMetadata | null;
        };
        Insert: {
          id?: string;
          session_id: string;
          role: MessageRole;
          content: string;
          created_at?: string;
          rag_metadata?: RagTurnMetadata | null;
        };
        Update: Partial<Database["public"]["Tables"]["chat_messages"]["Insert"]>;
        Relationships: [];
      };
      generated_questions: {
        Row: {
          id: string;
          session_id: string;
          content: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          content: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["generated_questions"]["Insert"]>;
        Relationships: [];
      };
      persona_live_transcripts: {
        Row: {
          id: string;
          session_id: string;
          content: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          content: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["persona_live_transcripts"]["Insert"]>;
        Relationships: [];
      };
      uploaded_files: {
        Row: {
          id: string;
          workspace_id?: string;
          filename: string;
          gcs_path: string;
          mime_type: string | null;
          size_bytes: number | null;
          status: FileStatus;
          error_message: string | null;
          chunk_count: number | null;
          pinecone_namespace: string | null;
          uploaded_at: string;
          vectorized_at: string | null;
        };
        Insert: {
          id?: string;
          workspace_id?: string;
          filename: string;
          gcs_path: string;
          mime_type?: string | null;
          size_bytes?: number | null;
          status?: FileStatus;
          error_message?: string | null;
          chunk_count?: number | null;
          pinecone_namespace?: string | null;
          uploaded_at?: string;
          vectorized_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["uploaded_files"]["Insert"]>;
        Relationships: [];
      };
      flow_charts: {
        Row: {
          id: string;
          workspace_id: string | null;
          session_id: string | null;
          prompt: string;
          image_url: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          workspace_id?: string | null;
          session_id?: string | null;
          prompt: string;
          image_url: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["flow_charts"]["Insert"]>;
        Relationships: [];
      };
      bc_table_catalog: {
        Row: {
          id: string;
          source_file_id: string | null;
          company_name: string;
          table_no: number;
          table_name: string;
          record_count: number;
          record_size_bytes: number | null;
          size_kb: number | null;
          ingested_at: string;
        };
        Insert: {
          id?: string;
          source_file_id?: string | null;
          company_name: string;
          table_no: number;
          table_name: string;
          record_count?: number;
          record_size_bytes?: number | null;
          size_kb?: number | null;
          ingested_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["bc_table_catalog"]["Insert"]>;
        Relationships: [];
      };
      bc_tables: {
        Row: {
          id: string;
          source_file_id: string;
          filename: string;
          sheet_name: string;
          bc_table_no: number | null;
          bc_table_name: string | null;
          columns: string[];
          row_count: number;
          ingested_at: string;
        };
        Insert: {
          id?: string;
          source_file_id: string;
          filename: string;
          sheet_name: string;
          bc_table_no?: number | null;
          bc_table_name?: string | null;
          columns: string[];
          row_count?: number;
          ingested_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["bc_tables"]["Insert"]>;
        Relationships: [];
      };
      bc_rows: {
        Row: {
          id: string;
          table_id: string;
          row_index: number;
          data: Record<string, unknown>;
          search_text: string;
        };
        Insert: {
          id?: string;
          table_id: string;
          row_index: number;
          data: Record<string, unknown>;
          search_text: string;
        };
        Update: Partial<Database["public"]["Tables"]["bc_rows"]["Insert"]>;
        Relationships: [];
      };
      bc_column_links: {
        Row: {
          id: string;
          source_table_id: string;
          column_name: string;
          links_to_table_name: string;
          links_to_field: string;
        };
        Insert: {
          id?: string;
          source_table_id: string;
          column_name: string;
          links_to_table_name: string;
          links_to_field?: string;
        };
        Update: Partial<Database["public"]["Tables"]["bc_column_links"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
