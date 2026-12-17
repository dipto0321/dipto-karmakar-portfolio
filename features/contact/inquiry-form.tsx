"use client"

import Script from "next/script"
import { useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"

import { siteConfig } from "@/content/site"
import type { InquiryErrors } from "@/lib/inquiries/validation"

type SubmissionState =
  | "idle"
  | "pending"
  | "queued"
  | "sent"
  | "needs_email"
  | "recovered"
  | "conflict"
  | "error"

const fields = [
  ["name", "Your name", true],
  ["email", "Email address", true],
  ["company", "Company (optional)", false],
  ["timeline", "Timeline (optional)", false],
  ["budget", "Budget range (optional)", false],
] as const

const services = [
  ["modernization", "Software modernization"],
  ["product_mvp", "Product and MVP engineering"],
  ["backend_api_integrations", "Backend APIs and integrations"],
  ["b2b_partnership", "Embedded B2B engineering"],
  ["other", "Other engineering work"],
] as const

const directEmail = siteConfig.contact.email
const emailAddress = directEmail.replace("mailto:", "")

type Turnstile = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string
  remove: (id: string) => void
}

function Challenge({
  siteKey,
  onToken,
}: {
  siteKey: string
  onToken: (token: string) => void
}) {
  const container = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const api = (window as Window & { turnstile?: Turnstile }).turnstile
    if (!ready || !container.current || !api) return
    const id = api.render(container.current, {
      sitekey: siteKey,
      action: "inquiry",
      size: "flexible",
      callback: (token: string) => {
        setFailed(false)
        onToken(token)
      },
      "expired-callback": () => onToken(""),
      "error-callback": () => {
        onToken("")
        setFailed(true)
      },
    })
    return () => api.remove(id)
  }, [ready, siteKey, onToken])
  return (
    <>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        onReady={() => setReady(true)}
        onError={() => setFailed(true)}
      />
      <div ref={container} />
      {failed && (
        <p role="alert">Verification unavailable. Please email me directly.</p>
      )}
    </>
  )
}

export function InquiryForm() {
  const [siteKey, setSiteKey] = useState<string | null>(null)
  const [token, setToken] = useState("")
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/inquiries?widget", { signal: controller.signal })
      .then(async (response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (typeof data?.siteKey === "string") setSiteKey(data.siteKey)
      })
      .catch(() => setSiteKey(null))
    return () => controller.abort()
  }, [])
  const formRef = useRef<HTMLFormElement>(null)
  const idempotencyKey = useRef<string | null>(null)
  const [state, setState] = useState<SubmissionState>("idle")
  const [errors, setErrors] = useState<InquiryErrors>({})
  const [notice, setNotice] = useState<string | null>(null)

  async function submitInquiry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (
      !token ||
      state === "pending" ||
      state === "sent" ||
      state === "recovered"
    )
      return

    const form = event.currentTarget
    const data = new FormData(form)
    const payload: Record<string, unknown> = Object.fromEntries(data.entries())
    payload["cf-turnstile-response"] = token
    payload.consent = data.has("consent")
    idempotencyKey.current ??= crypto.randomUUID()
    setState("pending")
    setErrors({})
    setNotice(null)

    try {
      const result = await fetch("/api/inquiries", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey.current,
        },
        body: JSON.stringify(payload),
      })
      const response = (await result.json()) as {
        ok?: boolean
        delivery?: "sent" | "pending" | "needs_email" | "recovered"
        errors?: InquiryErrors
        message?: string
      }

      if (result.status === 422) {
        setErrors(response.errors ?? {})
        setNotice(response.message ?? "Review the highlighted fields.")
        setState("error")
        return
      }
      if (result.status === 429) {
        setNotice(response.message ?? "Wait before trying again.")
        setState("error")
        return
      }
      if (result.status === 409) {
        setNotice(
          "Your earlier inquiry was saved. Email me directly if you need to change its details."
        )
        setState("conflict")
        return
      }
      if (!result.ok || !response.ok) {
        setNotice(response.message ?? null)
        setState("error")
        return
      }

      if (response.delivery === "needs_email") {
        setNotice(
          "Your inquiry is saved, but I could not confirm the email notification. Please email me directly so I can follow up."
        )
        setState("needs_email")
        return
      }

      if (response.delivery === "pending") {
        setNotice(
          "Your inquiry is saved and its notification is still processing. Please wait before sending a duplicate. If you have not heard back by the next business day, email me with your name and project details."
        )
        setState("queued")
        return
      }

      if (response.delivery === "recovered") {
        setNotice(
          "Your inquiry is saved and has been handled. I’ll follow up by email."
        )
        setState("recovered")
        idempotencyKey.current = null
        form.reset()
        return
      }

      setNotice(
        "Your inquiry is saved and the notification was sent. I’ll reply by email."
      )
      setState("sent")
      idempotencyKey.current = null
      form.reset()
    } catch {
      setNotice(
        "I could not reach the secure inquiry service. Please try again or email me directly."
      )
      setState("error")
    } finally {
      setToken("")
      setAttempt((value) => value + 1)
    }
  }

  const message =
    notice ??
    (state === "error"
      ? "I could not complete the secure submission. Your entries are still here; please try again or email me directly."
      : null)

  return (
    <div>
      <form
        ref={formRef}
        onSubmit={submitInquiry}
        className="space-y-5"
        aria-label="Secure client inquiry"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {fields.map(([name, label, required]) => {
            const error = errors[name]
            const isEmail = name === "email"
            return (
              <div key={name}>
                <label
                  htmlFor={`inquiry-${name}`}
                  className="text-sm font-medium"
                >
                  {label}
                </label>
                <input
                  id={`inquiry-${name}`}
                  name={name}
                  type={isEmail ? "email" : "text"}
                  required={required}
                  maxLength={name === "name" ? 100 : isEmail ? 254 : 120}
                  autoComplete={
                    name === "name"
                      ? "name"
                      : isEmail
                        ? "email"
                        : name === "company"
                          ? "organization"
                          : "off"
                  }
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `inquiry-${name}-error` : undefined}
                  className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                />
                {error && (
                  <p
                    id={`inquiry-${name}-error`}
                    className="mt-1 text-sm text-destructive"
                  >
                    {error}
                  </p>
                )}
              </div>
            )
          })}
        </div>

        <div>
          <label htmlFor="inquiry-service" className="text-sm font-medium">
            What kind of help do you need?
          </label>
          <select
            id="inquiry-service"
            name="service"
            required
            aria-invalid={errors.service ? true : undefined}
            aria-describedby={
              errors.service ? "inquiry-service-error" : undefined
            }
            className="mt-1.5 min-h-11 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
            defaultValue=""
          >
            <option value="" disabled>
              Select a service
            </option>
            {services.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          {errors.service && (
            <p
              id="inquiry-service-error"
              className="mt-1 text-sm text-destructive"
            >
              {errors.service}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="inquiry-description" className="text-sm font-medium">
            Tell me about the work
          </label>
          <textarea
            id="inquiry-description"
            name="description"
            required
            minLength={10}
            maxLength={4000}
            rows={5}
            aria-invalid={errors.description ? true : undefined}
            aria-describedby={
              errors.description ? "inquiry-description-error" : undefined
            }
            className="mt-1.5 w-full resize-y rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
          />
          {errors.description && (
            <p
              id="inquiry-description-error"
              className="mt-1 text-sm text-destructive"
            >
              {errors.description}
            </p>
          )}
        </div>

        <div
          className="absolute -left-[10000px] h-px w-px overflow-hidden"
          aria-hidden="true"
        >
          <label htmlFor="inquiry-website">Leave this field empty</label>
          <input
            id="inquiry-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
          />
        </div>

        <div>
          <label className="flex items-start gap-3 text-sm leading-relaxed">
            <input
              name="consent"
              type="checkbox"
              required
              aria-invalid={errors.consent ? true : undefined}
              aria-describedby={
                errors.consent ? "inquiry-consent-error" : undefined
              }
              className="mt-1 size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            />
            <span>
              I agree that Dipto can store this inquiry privately and use it to
              respond. The inquiry notification may be processed by an email
              provider. My information will be kept for up to 180 days.
            </span>
          </label>
          {errors.consent && (
            <p
              id="inquiry-consent-error"
              className="mt-1 text-sm text-destructive"
            >
              {errors.consent}
            </p>
          )}
          <p className="mt-2 pl-7 text-xs leading-relaxed text-muted-foreground">
            See the{" "}
            <Link
              href="/privacy#client-inquiries"
              className="underline underline-offset-2"
            >
              privacy and retention details
            </Link>
            .
          </p>
        </div>

        <div aria-live="polite" aria-atomic="true" className="min-h-6">
          {message && (
            <p
              role={
                state === "error" || state === "conflict" ? "alert" : "status"
              }
              className="text-sm text-muted-foreground"
            >
              {message}
            </p>
          )}
        </div>

        {siteKey ? (
          state !== "sent" &&
          state !== "recovered" && (
            <Challenge key={attempt} siteKey={siteKey} onToken={setToken} />
          )
        ) : (
          <p className="text-sm">
            The secure form is unavailable. Please email me directly.
          </p>
        )}
        <button
          type="button"
          onClick={() => formRef.current?.requestSubmit()}
          disabled={
            !token ||
            state === "pending" ||
            state === "sent" ||
            state === "recovered"
          }
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-70"
        >
          {state === "pending"
            ? "Sending securely…"
            : state === "queued"
              ? "Check notification status"
              : "Send inquiry"}
        </button>
      </form>

      <noscript>
        <div className="mt-3 rounded-md border border-border p-4 text-sm text-muted-foreground">
          <p>
            This secure form needs JavaScript. To send your inquiry without it,
            email me directly and include your name, service, and project
            details.
          </p>
          <a
            href={`${directEmail}?subject=${encodeURIComponent("Engineering project inquiry")}`}
            className="mt-2 inline-flex min-h-11 items-center font-medium text-accent-cyan underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            Email {emailAddress}
          </a>
        </div>
      </noscript>

      <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
        Prefer email or having trouble with the form?{" "}
        <a
          href={`${directEmail}?subject=${encodeURIComponent("Engineering project inquiry")}`}
          aria-label={emailAddress}
          className="font-medium text-accent-cyan underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Email {emailAddress}
        </a>
        .
      </p>
    </div>
  )
}
