"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { PublicNavbar } from "@/components/layout/public-navbar";
import { SiteFooter } from "@/components/layout/site-footer";
import { Button, ButtonLink } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { ApiRequestError, AuthTokenRetrievalError, protectedApiRequest } from "@/lib/api-client";
import { useAuthSession } from "@/providers/auth-provider";
import { buildAiHistory, parseAiChatResponse, type AiHistoryMessage, type AiReference } from "./ai-contract";
import { useTranslation } from "@/i18n/use-translation";

type Message =
  | { readonly role: "user"; readonly content: string }
  | { readonly role: "assistant"; readonly content: string; readonly references: readonly AiReference[] };

export function AiAssistantPage() {
  const { t } = useTranslation();
  const session = useAuthSession();
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<{ message: string; retryAfterSeconds?: number } | null>(null);
  const [lastUserMessage, setLastUserMessage] = useState<string | null>(null);
  const inFlight = useRef(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, pending]);

  const role = session.data?.user.role;
  const aiRole = role === "user" || role === "operator" || role === "admin";
  const authenticatedAiUser = !session.isPending && Boolean(session.data) && aiRole;

  const submitMessage = async (message: string) => {
    const content = message.trim();
    if (!content || inFlight.current) return;
    if (!authenticatedAiUser) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    setLastUserMessage(content);
    setDraft("");
    setMessages((current) => [...current, { role: "user", content }]);

    const history = buildAiHistory(
      messages.map((item): AiHistoryMessage => ({
        role: item.role,
        content: item.content,
      })),
    );
    try {
      const payload = await protectedApiRequest<unknown>("ai/chat", {
        method: "POST",
        body: { message: content, history },
      });
      const response = parseAiChatResponse(payload);
      setMessages((current) => [
        ...current,
        { role: "assistant", content: response.reply, references: response.references },
      ]);
    } catch (cause) {
      if (cause instanceof AuthTokenRetrievalError) {
        setError({ message: t("ai.sessionCouldNotBeVerified") });
      } else if (cause instanceof ApiRequestError) {
        if (cause.status === 429) {
          setError({
            message: t("ai.temporaryUsageLimit"),
            ...(cause.retryAfterSeconds === undefined ? {} : { retryAfterSeconds: cause.retryAfterSeconds }),
          });
        } else if (cause.code === "AI_UNAVAILABLE" || cause.status === 503) {
          setError({ message: t("ai.temporarilyUnavailable") });
        } else if (cause.status === 401) {
          setError({ message: t("ai.pleaseSignInAsBuyer") });
        } else {
          setError({ message: cause.message || t("ai.somethingWentWrong") });
        }
      } else {
        setError({ message: t("ai.serviceCouldNotBeReached") });
      }
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  };

  const retry = () => {
    if (lastUserMessage) void submitMessage(lastUserMessage);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void submitMessage(draft);
    }
  };

  const suggestionPrompts = [
    t("ai.whichFruitsAreAvailable"),
    t("ai.howDoesPreOrderingWork"),
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <section className="border-b border-outline-variant bg-surface">
        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-6 px-4 py-10 md:flex-row md:items-end sm:px-8">
          <div className="flex max-w-2xl flex-col gap-3">
            <div className="inline-flex items-center gap-2 self-start">
              <span className="font-mono text-label-sm uppercase tracking-wider text-primary">{t("ai.krishiHaatIntelligence")}</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary-container px-2.5 py-0.5 font-label text-label-sm text-on-secondary-container">
                <span className="h-1.5 w-1.5 rounded-full bg-secondary" />{t("ai.aiAssistant")}
              </span>
            </div>
            <h1 className="font-headline text-headline-lg-mobile text-on-surface sm:text-headline-lg">{t("ai.yourSmartGuide")}</h1>
            <p className="font-body text-body-lg text-on-surface-variant">{t("ai.askAboutSeasonalCrops")}</p>
          </div>
        </div>
      </section>

      <main id="main-content" className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-10 px-4 py-8 sm:px-8">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <aside className="flex flex-col gap-5 rounded-md border border-outline-variant bg-surface-container-lowest p-6 lg:col-span-4">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary"><Icon name="eco" className="h-[22px] w-[22px]" /></span>
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-sm">{t("ai.krishiHaatAI")}</h2>
                <p className="font-body text-body-sm text-on-surface-variant">{t("ai.builtToHelpBuyers")}</p>
              </div>
            </div>
            <div className="flex flex-col gap-3 border-t border-outline-variant pt-4">
              <h3 className="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">{t("ai.howICanHelp")}</h3>
              {[t("ai.discoverAvailableHarvests"), t("ai.understandCropsAndSeasons"), t("ai.getPreOrderGuidance")].map((item) => (
                <div key={item} className="flex items-start gap-2.5 font-body text-body-sm"><Icon name="check_circle" className="mt-0.5 h-[18px] w-[18px] shrink-0 text-secondary" /><span>{item}</span></div>
              ))}
            </div>
            <div className="rounded border border-outline-variant bg-surface-container-low p-3.5 font-body text-body-sm text-on-surface-variant">
              {t("ai.aiResponsesMayBeInaccurate")}
            </div>
          </aside>

          <section aria-label={t("ai.conversationWorkspace")} className="flex min-h-[640px] flex-col rounded-md border border-outline-variant bg-surface-container-lowest lg:col-span-8">
            <div className="flex items-center justify-between border-b border-outline-variant px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded bg-primary-container text-on-primary-container"><Icon name="eco" className="h-[18px] w-[18px]" /></span>
                <div><h2 className="font-title text-title-md">{t("ai.krishiHaatAI")}</h2><p className="font-body text-body-sm text-on-surface-variant">{t("ai.harvestAssistant")}</p></div>
              </div>
              <button type="button" onClick={() => { setMessages([]); setError(null); setLastUserMessage(null); }} className="inline-flex items-center gap-2 rounded border border-outline-variant px-3 py-2 font-label text-label-md">
                <Icon name="refresh" className="h-[16px] w-[16px]" />{t("ai.newChat")}
              </button>
            </div>

            <div ref={listRef} className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 py-5">
              {messages.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-md bg-secondary-container text-primary"><Icon name="eco" className="h-6 w-6" /></span>
                  <h2 className="font-headline text-headline-sm">{t("ai.helloHowCanIHelp")}</h2>
                  <div className="grid w-full max-w-xl grid-cols-1 gap-2 md:grid-cols-2">
                    {suggestionPrompts.map((prompt) => (
                      <button key={prompt} type="button" disabled={!authenticatedAiUser || pending} onClick={() => void submitMessage(prompt)} className="rounded border border-outline-variant bg-surface-container-lowest px-3 py-2.5 text-left font-body text-body-sm hover:border-primary disabled:cursor-not-allowed disabled:opacity-50">{prompt}</button>
                    ))}
                  </div>
                </div>
              ) : null}

              {messages.map((message, index) => (
                <div key={`${message.role}-${index}`} className={message.role === "user" ? "flex justify-end" : "flex items-start gap-2.5"}>
                  {message.role === "assistant" ? <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-primary-container text-on-primary-container"><Icon name="eco" className="h-[18px] w-[18px]" /></span> : null}
                  <div className={message.role === "user" ? "max-w-[82%] rounded-md bg-primary px-3.5 py-2.5 font-body text-body-sm text-on-primary" : "flex max-w-[82%] flex-col gap-2.5 rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-sm"}>
                    <p className="whitespace-pre-wrap">{message.content}</p>
                    {message.role === "assistant" && message.references.length > 0 ? (
                      <div className="flex flex-col gap-1.5">
                        {message.references.map((reference) => (
                          <Link key={reference.id} href={reference.href} className="inline-flex items-center gap-1 font-label text-label-sm text-primary">
                            {reference.title}<Icon name="arrow_forward" className="h-[14px] w-[14px]" />
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}

              {pending ? (
                <div className="flex items-start gap-2.5" aria-label={t("ai.aiIsResponding")}>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-primary-container text-on-primary-container"><Icon name="eco" className="h-[18px] w-[18px]" /></span>
                  <div className="flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface px-3.5 py-3"><span className="h-2 w-2 rounded-full bg-secondary" /><span className="h-2 w-2 rounded-full bg-secondary/60" /><span className="h-2 w-2 rounded-full bg-secondary/30" /></div>
                </div>
              ) : null}

              {error ? (
                <div role="alert" className="flex items-start justify-between gap-3 rounded-md border border-error/30 bg-error/5 p-3.5">
                  <div className="flex items-start gap-2.5"><Icon name="error_outline" className="h-[18px] w-[18px] shrink-0 text-error" /><p className="font-body text-body-sm">{error.message}{error.retryAfterSeconds ? ` Retry in ${error.retryAfterSeconds} seconds.` : ""}</p></div>
                  {lastUserMessage ? <button type="button" onClick={retry} disabled={pending} className="shrink-0 rounded border border-outline-variant px-3 py-1.5 font-label text-label-sm">{t("ai.retry")}</button> : null}
                </div>
              ) : null}
            </div>

            {!session.isPending && !session.data ? (
              <div className="border-t border-outline-variant p-4">
                <div className="flex flex-col items-center justify-between gap-3 rounded border border-outline-variant bg-surface-container-low p-4 sm:flex-row">
                  <p className="font-body text-body-sm text-on-surface-variant">{t("ai.signInAsBuyerToSendMessages")}</p>
                  <ButtonLink href={`/login?returnTo=${encodeURIComponent("/ai-assistant")}`} size="sm">{t("ai.login")}</ButtonLink>
                </div>
              </div>
            ) : !aiRole ? (
              <div className="border-t border-outline-variant p-4 text-center font-body text-body-sm text-on-surface-variant">{t("ai.aiAssistantAvailableTo")}</div>
            ) : (
              <form
                onSubmit={(event) => { event.preventDefault(); void submitMessage(draft); }}
                className="border-t border-outline-variant p-4"
              >
                <div className="flex items-end gap-3">
                  <label htmlFor="ai-prompt" className="sr-only">{t("ai.askKrishiHaatAI")}</label>
                  <textarea id="ai-prompt" rows={2} value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={handleKeyDown} maxLength={2_000} placeholder={`${t("ai.askKrishiHaatAI")}...`} className="flex-1 resize-none rounded border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md" />
                  <Button type="submit" disabled={!draft.trim() || pending || !authenticatedAiUser}>
                    {pending ? t("ai.sending") : t("ai.send")}
                  </Button>
                </div>
              </form>
            )}
          </section>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
