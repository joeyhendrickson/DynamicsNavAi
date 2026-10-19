"use client";

import { useState } from "react";
import { useAdvisorChat } from "@/hooks/useAdvisorChat";
import { SessionSidebar } from "@/components/SessionSidebar";
import { PanelHeader } from "@/components/PanelHeader";
import { ChatMessageList } from "@/components/ChatMessageList";
import { ChatComposer } from "@/components/ChatComposer";
import { EvidencePanel } from "@/components/EvidencePanel";
import { ConfidenceBadge } from "@/components/ConfidenceBadge";
import { exportTranscript, downloadSessionPdf } from "@/lib/export";
import { prepareChatImage, revokePreparedImagePreview } from "@/lib/client-image";

type AdvisorView = "chat" | "evidence";

export function AdvisorTab() {
  const {
    sessions,
    currentSessionId,
    messages,
    activeEvidence,
    evidenceByMessageId,
    selectEvidenceForMessage,
    loadingSessions,
    sending,
    error,
    createSession,
    selectSession,
    renameSession,
    deleteSession,
    send,
  } = useAdvisorChat();

  const [view, setView] = useState<AdvisorView>("chat");
  const [flowChartOpen, setFlowChartOpen] = useState(false);
  const [flowChartPrompt, setFlowChartPrompt] = useState("");
  const [generatingChart, setGeneratingChart] = useState(false);
  const [renameFocusSessionId, setRenameFocusSessionId] = useState<string | null>(null);
  const [headerRenameFocus, setHeaderRenameFocus] = useState(false);

  const currentTitle = sessions.find((s) => s.id === currentSessionId)?.title ?? "New Sessions";

  const handleCreateSession = async () => {
    const session = await createSession();
    if (session?.id) {
      setRenameFocusSessionId(session.id);
      setHeaderRenameFocus(true);
    }
  };

  const handleRename = (title: string) => {
    if (currentSessionId) renameSession(title, currentSessionId);
  };

  const handleSidebarRename = (sessionId: string, title: string) => {
    renameSession(title, sessionId);
  };

  const generateFlowChart = async () => {
    if (!flowChartPrompt.trim()) return;
    setGeneratingChart(true);
    let sessionId = currentSessionId;
    if (!sessionId) {
      const session = await createSession();
      sessionId = session?.id ?? null;
    }
    try {
      const res = await fetch("/api/flowchart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, prompt: flowChartPrompt }),
      });
      const data = await res.json();
      if (data.imageUrl && sessionId) {
        await selectSession(sessionId);
      }
      setFlowChartPrompt("");
      setFlowChartOpen(false);
    } finally {
      setGeneratingChart(false);
    }
  };

  const [exportError, setExportError] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const handlePdfExport = async (scope: "chat" | "evidence" | "full") => {
    if (!currentSessionId) return;
    setExportError(null);
    setExportingPdf(true);
    try {
      await downloadSessionPdf(currentSessionId, scope);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : "PDF export failed");
    } finally {
      setExportingPdf(false);
    }
  };

  const openEvidence = () => setView("evidence");

  return (
    <div className="flex h-full">
      <SessionSidebar
        sessions={sessions}
        currentSessionId={currentSessionId}
        loading={loadingSessions}
        onSelect={selectSession}
        onCreate={handleCreateSession}
        onRename={handleSidebarRename}
        onDelete={deleteSession}
        renameSessionId={renameFocusSessionId}
        onRenameFocusHandled={() => setRenameFocusSessionId(null)}
        createButtonLabel="+ New Sessions"
        defaultTitle="New Sessions"
        entityLabel="session"
        loadingLabel="Loading sessions…"
        emptyLabel="No sessions yet."
        hintText="Full conversations are saved per session. Double-click to rename; hover to delete."
      />
      <div className="flex-1 flex flex-col min-w-0">
        <PanelHeader
          title={currentTitle}
          subtitle="Sudden Impact Labs Advisor — Business Central process guidance"
          onSave={currentSessionId ? handleRename : undefined}
          autoFocusRename={headerRenameFocus}
          onRenameFocusHandled={() => setHeaderRenameFocus(false)}
          exportActions={
            currentSessionId
              ? [
                  {
                    label: "Markdown",
                    onClick: () => exportTranscript(currentTitle, messages),
                  },
                  {
                    label: "PDF — Chat",
                    onClick: () => handlePdfExport("chat"),
                  },
                  {
                    label: "PDF — Evidence & Logic",
                    onClick: () => handlePdfExport("evidence"),
                  },
                  {
                    label: "PDF — Full session",
                    onClick: () => handlePdfExport("full"),
                  },
                ]
              : undefined
          }
          disabled={!currentSessionId}
        />

        {exportError && (
          <p className="px-4 py-1 text-xs text-danger border-b border-border">{exportError}</p>
        )}

        <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-2 gap-3">
          <nav className="flex gap-1 bg-surface-2 rounded-lg p-0.5">
            <button
              onClick={() => setView("chat")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                view === "chat"
                  ? "bg-accent text-bg"
                  : "text-muted hover:text-text"
              }`}
            >
              Chat
            </button>
            <button
              onClick={() => setView("evidence")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                view === "evidence"
                  ? "bg-accent text-bg"
                  : "text-muted hover:text-text"
              }`}
            >
              Evidence &amp; Logic
            </button>
          </nav>

          {activeEvidence && (
            <ConfidenceBadge
              score={activeEvidence.confidence.score}
              label={activeEvidence.confidence.label}
              onClick={openEvidence}
            />
          )}
        </div>

        {flowChartOpen && view === "chat" && (
          <div className="border-b border-border bg-surface-2 px-4 py-3 flex gap-2 items-center">
            <input
              value={flowChartPrompt}
              onChange={(e) => setFlowChartPrompt(e.target.value)}
              placeholder="Describe the process to diagram, e.g. 'Purchase order approval workflow for the AP clerk persona'"
              className="flex-1 rounded-md bg-surface border border-border px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-accent"
              onKeyDown={(e) => e.key === "Enter" && generateFlowChart()}
            />
            <button
              onClick={generateFlowChart}
              disabled={generatingChart || !flowChartPrompt.trim()}
              className="rounded-md bg-accent hover:bg-accent-hover disabled:opacity-40 transition-colors text-xs font-medium px-3 py-1.5 text-bg whitespace-nowrap"
            >
              {generatingChart ? "Generating…" : "Generate"}
            </button>
            <button
              onClick={() => setFlowChartOpen(false)}
              className="text-xs text-muted hover:text-text px-2"
            >
              Cancel
            </button>
          </div>
        )}

        {view === "chat" ? (
          <>
            <ChatMessageList
              messages={messages}
              emptyHint="Ask about Business Central processes, attach screenshots for interpretation, or request a process flow chart. Answers are grounded in your knowledge base."
              evidenceByMessageId={evidenceByMessageId}
              onViewEvidence={(messageId) => {
                selectEvidenceForMessage(messageId);
                setView("evidence");
              }}
            />
            {error && <p className="px-4 py-1 text-xs text-danger">{error}</p>}
            <ChatComposer
              onSend={(text, images) => send(text, images)}
              disabled={sending}
              placeholder="Ask the advisor or attach a screenshot…"
              allowImages
              onPrepareImage={prepareChatImage}
              onRevokeImagePreview={revokePreparedImagePreview}
              secondaryAction={{
                label: "🧩 Flow chart",
                onClick: () => setFlowChartOpen((v) => !v),
              }}
            />
          </>
        ) : (
          <EvidencePanel
            metadata={activeEvidence}
            onExportPdf={
              currentSessionId ? () => handlePdfExport("evidence") : undefined
            }
            exportingPdf={exportingPdf}
          />
        )}
      </div>
    </div>
  );
}
