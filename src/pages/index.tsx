import { Code2 } from "lucide-react"
import {
  type GetServerSidePropsContext,
  type InferGetServerSidePropsType,
  type NextPage,
} from "next"
import { signIn, useSession } from "next-auth/react"
import { useRouter } from "next/router"
import { useEffect, useState } from "react"
import { useForm, type SubmitHandler } from "react-hook-form"
import Field from "~/components/General/Field"
import { switchOptionClasses } from "~/components/Layout/PageHeader"

// NextAuth error messages (https://next-auth.js.org/configuration/pages)
// get thrown as query parameters in the URL
const nextAuthErrorMessages = {
  Signin: "Versuche dich mit einem anderen Account anzumelden.",
  OAuthSignin: "Versuche dich mit einem anderen Account anzumelden.",
  OAuthCallback: "Versuche dich mit einem anderen Account anzumelden.",
  OAuthCreateAccount: "Versuche dich mit einem anderen Account anzumelden.",
  EmailCreateAccount: "Versuche dich mit einem anderen Account anzumelden.",
  Callback: "Versuche dich mit einem anderen Account anzumelden.",
  OAuthAccountNotLinked:
    "Um die Sicherheit deines Accounts zu bestätigen, melde dich mit demselben Account an, den du ursprünglich verwendet hast.",
  EmailSignin: "Die E-Mail konnte nicht gesendet werden.",
  CredentialsSignin: "Anmeldung fehlgeschlagen. Überprüfe die angegebenen Daten.",
  SessionRequired: "Bitte melde dich an, um auf diese Seite zuzugreifen.",
  default: "Ein unerwarteter Fehler ist aufgetreten. Bitte versuche es später erneut.",
}

type FormData = {
  username: string
  password: string
  email: string
}

type HomeProps = InferGetServerSidePropsType<typeof getServerSideProps> & {
  isProduction: boolean
  keycloakEnabled: boolean
  ldapEnabled: boolean
}

const Home: NextPage<HomeProps> = ({ isProduction, keycloakEnabled, ldapEnabled }) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormData>()
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const loginMethods = [
    ...(keycloakEnabled ? [{ key: "keycloak", label: "ASL-Account" } as const] : []),
    ...(ldapEnabled ? [{ key: "credentials", label: "Benutzername" } as const] : []),
    ...(!isProduction ? [{ key: "email", label: "Server Konsole" } as const] : []),
  ]
  const [activeTab, setActiveTab] = useState(loginMethods[0]?.key)
  const router = useRouter() // Handle NextAuth errors from query parameters
  const authError = router.query.error
  const queryErrorMessage =
    authError && typeof authError === "string"
      ? (nextAuthErrorMessages[authError as keyof typeof nextAuthErrorMessages] ??
        nextAuthErrorMessages.default)
      : null
  const visibleError = error ?? queryErrorMessage

  // the server only redirects on page load - this page may still be open from before the login
  // (e.g. in a second tab), the session gets refreshed there once it is focused
  const loggedIn = useSession().status === "authenticated"
  useEffect(() => {
    if (loggedIn) void router.replace("/buy")
    // the router changes with every navigation, but only the login matters here
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn])

  useEffect(() => {
    if (authError && typeof authError === "string") {
      // Clear the error from URL to prevent it from persisting
      const restQuery = { ...router.query }
      delete restQuery.error
      void router.replace({ pathname: router.pathname, query: restQuery }, undefined, {
        shallow: true,
      })
    }
  }, [authError, router])

  const onCredentialsSubmit: SubmitHandler<FormData> = async (data) => {
    setError(null)
    setSuccess(null)
    try {
      const result = await signIn("credentials", {
        username: data.username,
        password: data.password,
        redirect: false,
      })

      if (result?.ok) {
        void router.push("/buy")
      } else if (result?.error) {
        console.error("Login error:", result.error)
        if (result.error === "CredentialsSignin") {
          setError(nextAuthErrorMessages.CredentialsSignin)
        } else {
          setError(nextAuthErrorMessages.default)
        }
      }
    } catch (err) {
      console.error("Login exception:", err)
      setError(nextAuthErrorMessages.default)
    }
  }

  const onEmailSubmit: SubmitHandler<FormData> = async (data) => {
    setError(null)
    setSuccess(null)
    try {
      const result = await signIn("email", {
        email: data.email,
        redirect: false,
      })

      if (result?.error) {
        setError(nextAuthErrorMessages.EmailSignin)
      } else if (result?.ok) {
        setSuccess("Ein Magic Link wurde in der Serverkonsole generiert.")
      }
    } catch {
      setError(nextAuthErrorMessages.default)
    }
  }

  if (loggedIn) return null

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-6 px-4 py-8">
      <header className="text-center">
        <h1 className="text-5xl font-extrabold tracking-tight text-white sm:text-6xl">
          <span className="text-primary">Lab</span> Eats
        </h1>
        <p className="mt-4 text-lg">Willkommen! Bitte melde dich an.</p>
      </header>

      <div className="panel space-y-5 p-4 sm:p-6">
        {loginMethods.length > 1 && (
          <div
            className="rounded-field border-base-content/10 bg-base-200 flex border p-1"
            role="group"
            aria-label="Art der Anmeldung"
          >
            {loginMethods.map((method) => (
              <button
                type="button"
                key={method.key}
                aria-pressed={activeTab === method.key}
                className={switchOptionClasses(activeTab === method.key)}
                onClick={() => setActiveTab(method.key)}
              >
                {method.label}
              </button>
            ))}
          </div>
        )}

        {visibleError && (
          <p
            role="alert"
            className="rounded-field border-error/40 bg-error/10 border p-3 text-white"
          >
            {visibleError}
          </p>
        )}
        {success && (
          <p
            role="status"
            className="rounded-field border-success/40 bg-success/10 border p-3 text-white"
          >
            {success}
          </p>
        )}

        {activeTab === "credentials" && (
          <form onSubmit={handleSubmit(onCredentialsSubmit)} className="space-y-4">
            <Field label="ASL-Benutzername" error={errors.username?.message}>
              <input
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                placeholder="max.mustermann"
                className={`input w-full ${errors.username ? "input-error" : ""}`}
                {...register("username", {
                  required: "Gib deinen Benutzernamen ein.",
                  minLength: { value: 2, message: "Der Benutzername hat mindestens 2 Zeichen." },
                })}
              />
            </Field>
            <Field label="Passwort" error={errors.password?.message}>
              <input
                type="password"
                autoComplete="current-password"
                className={`input w-full ${errors.password ? "input-error" : ""}`}
                {...register("password", { required: "Gib dein Passwort ein." })}
              />
            </Field>
            <button type="submit" className="btn btn-primary btn-block" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-sm loading-spinner" />}
              Anmelden
            </button>
          </form>
        )}

        {activeTab === "email" && (
          <form onSubmit={handleSubmit(onEmailSubmit)} className="space-y-4">
            <Field
              label="E-Mail-Adresse"
              hint="Nur in der Entwicklung: Der Magic Link erscheint in der Serverkonsole."
              error={errors.email?.message}
            >
              <input
                type="email"
                placeholder="max.mustermann@example.com"
                className={`input w-full ${errors.email ? "input-error" : ""}`}
                {...register("email", {
                  required: "Gib deine E-Mail-Adresse ein.",
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: "Das ist keine gültige E-Mail-Adresse.",
                  },
                })}
              />
            </Field>
            <button type="submit" className="btn btn-primary btn-block" disabled={isSubmitting}>
              {isSubmitting && <span className="loading loading-sm loading-spinner" />}
              Magic Link senden
            </button>
          </form>
        )}

        {activeTab === "keycloak" && (
          <button
            type="button"
            className="btn btn-primary btn-block"
            onClick={() =>
              void signIn("keycloak", {
                callbackUrl: new URL("/buy", window.location.origin).toString(),
              })
            }
          >
            Mit ASL-Account anmelden
          </button>
        )}
      </div>

      <a
        className="btn btn-ghost btn-sm self-center"
        target="_blank"
        rel="noopener noreferrer"
        href="https://github.com/13bytes/labfooddesk"
      >
        <Code2 className="h-5 w-5" />
        GitHub
      </a>
    </div>
  )
}

export async function getServerSideProps(context: GetServerSidePropsContext) {
  const { req, res } = context
  // Get the session from the server using the getServerSession wrapper function
  const { getServerAuthSession, keycloakEnabled, ldapEnabled } = await import("~/server/auth")

  const session = await getServerAuthSession({ req, res })
  // If user is already logged in, redirect
  if (session) {
    return {
      redirect: {
        destination: "/buy",
        permanent: false,
      },
    }
  }

  return {
    props: {
      isProduction: process.env.NODE_ENV === "production",
      keycloakEnabled,
      ldapEnabled,
    },
  }
}

export default Home
