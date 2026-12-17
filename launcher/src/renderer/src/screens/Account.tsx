/** Every skin account screen: create, sign in, forgotten password, and account settings. */
import { useState, type FormEvent, type ReactNode } from 'react';
import type { AccountAction, AccountStatus } from '../../../common/api';
import { Button, Choice, Page, Panel } from '../ui';

export type RunAccount = (action: AccountAction) => Promise<boolean>;

interface Field {
  name: string;
  label: string;
  type?: 'password' | 'email';
  optional?: boolean;
  /** The big box for an emailed code. */
  code?: boolean;
  hint?: string;
}

function Form({ fields, submit, onSubmit, children, danger }: {
  fields: Field[];
  submit: string;
  onSubmit: (values: Record<string, string>) => Promise<boolean>;
  children?: ReactNode;
  danger?: boolean;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const send = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    if (await onSubmit(values)) setValues({});
    setBusy(false);
  };
  return (
    <form onSubmit={send} className="flex flex-col gap-2">
      {children}
      {fields.map((field) => (
        <label key={field.name} className="flex flex-col gap-1 text-xs text-muted">
          {field.label}
          <input type={field.type ?? 'text'} required={!field.optional} value={values[field.name] ?? ''}
            {...(field.code ? { inputMode: 'numeric' as const, maxLength: 6, autoComplete: 'one-time-code', placeholder: '------' } : {})}
            onChange={(e) => setValues({ ...values, [field.name]: e.target.value })}
            className={field.code
              ? 'rounded-xl border-2 border-accent bg-black/40 px-3 py-3 text-center font-mono text-2xl tracking-[0.5em] text-white'
              : 'rounded-xl border border-line bg-black/30 px-3 py-2 text-sm text-white'} />
          {field.hint && <span className="leading-relaxed">{field.hint}</span>}
        </label>
      ))}
      <Button type="submit" kind={danger ? 'danger' : 'primary'} disabled={busy}>{busy ? 'Working...' : submit}</Button>
    </form>
  );
}

function SignedOut({ run }: { run: RunAccount }) {
  const [tab, setTab] = useState<'in' | 'up' | 'forgot'>('in');
  return (
    <div className="mx-auto w-[420px]">
      <div className="mb-3 flex justify-center">
        <Choice label="Account" value={tab} onChange={setTab}
          options={[{ value: 'in', label: 'Sign in' }, { value: 'up', label: 'Create account' }, { value: 'forgot', label: 'Forgot password' }]} />
      </div>
      <Panel>
        {tab === 'in' && (
          <Form key="in" submit="Sign in"
            fields={[{ name: 'username', label: 'Username' }, { name: 'password', label: 'Password', type: 'password' }]}
            onSubmit={(v) => run({ type: 'signIn', username: v.username, password: v.password })} />
        )}
        {tab === 'up' && (
          <Form key="up" submit="Create account"
            fields={[
              { name: 'username', label: 'Username (your in-game name, 3 to 16 letters, numbers or _)' },
              { name: 'password', label: 'Password (at least 8 characters)', type: 'password' },
              { name: 'email', label: 'Email (optional, but needed to reset a forgotten password)', type: 'email', optional: true,
                hint: 'We email you a 6-digit code. The email is saved only after you type that code.' },
            ]}
            onSubmit={(v) => run({ type: 'signUp', username: v.username, password: v.password, email: v.email })} />
        )}
        {tab === 'forgot' && (
          <div className="flex flex-col gap-3">
            <p className="text-xs text-muted">
              We email a code to the address confirmed on your account. Without a confirmed email, a password cannot be reset.
            </p>
            <Form key="ask" submit="Email me a code" fields={[{ name: 'username', label: 'Username' }]}
              onSubmit={(v) => run({ type: 'requestReset', username: v.username })} />
            <Form key="set" submit="Set new password"
              fields={[
                { name: 'username', label: 'Username' },
                { name: 'code', label: 'Code from the email' },
                { name: 'password', label: 'New password', type: 'password' },
              ]}
              onSubmit={(v) => run({ type: 'resetWithCode', username: v.username, code: v.code, newPassword: v.password })} />
          </div>
        )}
      </Panel>
    </div>
  );
}

const STEPS = ['Enter your email', 'Type the code (required)', 'Email saved'];

function Steps({ at }: { at: 1 | 2 }) {
  return (
    <ol className="mb-4 flex gap-2 text-xs font-semibold">
      {STEPS.map((name, i) => {
        const done = i + 1 < at;
        const now = i + 1 === at;
        return (
          <li key={name} aria-current={now ? 'step' : undefined}
            className={`flex flex-1 items-center gap-2 rounded-xl border px-3 py-2 ${
              now ? 'border-accent bg-accent/15 text-white' : done ? 'border-accent/40 text-accent' : 'border-line text-muted'
            }`}>
            <span className={`grid size-5 flex-none place-items-center rounded-full text-[11px] ${
              now || done ? 'bg-accent text-ink' : 'bg-white/10'
            }`}>{done ? '\u2713' : i + 1}</span>
            {name}
          </li>
        );
      })}
    </ol>
  );
}

/** Adding an email takes two steps; this makes the second one impossible to miss. */
function EmailPanel({ account, run }: { account: AccountStatus; run: RunAccount }) {
  const password: Field = { name: 'password', label: 'Your password', type: 'password' };
  const sendTo = (submit: string, label: string) => (
    <Form submit={submit} fields={[{ name: 'email', label, type: 'email' }, password]}
      onSubmit={(v) => run({ type: 'addEmail', email: v.email, password: v.password })} />
  );
  const more = 'mt-4 text-sm [&>summary]:cursor-pointer [&>summary]:font-semibold [&>summary]:text-muted [&>form]:mt-3 [&>form]:max-w-xs';

  if (account.pendingEmail) {
    return (
      <Panel className="col-span-2 border-accent/60!">
        <Steps at={2} />
        <h2 className="text-lg font-extrabold">One more step: type your code</h2>
        <p className="mb-3 mt-1 text-sm text-muted">
          We sent a 6-digit code to <b className="text-white">{account.pendingEmail}</b>.{' '}
          <b className="text-accent">Your email is not saved until you type it here.</b>
          {account.email && ` Until then, ${account.email} stays on your account.`}
        </p>
        <div className="max-w-xs">
          <Form submit="Confirm email" fields={[{ name: 'code', label: 'Code from the email', code: true }]}
            onSubmit={(v) => run({ type: 'verifyEmail', code: v.code })} />
        </div>
        <p className="mt-2 text-xs text-muted">It works once and expires after 15 minutes. Not there? Check your spam folder.</p>
        <details className={more}>
          <summary>No email, or wrong address?</summary>
          {sendTo('Send a new code', 'Email address')}
        </details>
      </Panel>
    );
  }
  if (account.email) {
    return (
      <Panel className="col-span-2">
        <h2 className="text-[15px] font-bold"><span className="text-accent">{'\u2713'}</span> Email confirmed</h2>
        <p className="mt-1 text-sm text-muted">{account.email} can be used to reset your password.</p>
        <details className={more}>
          <summary>Change email</summary>
          {sendTo('Send code', 'New email')}
        </details>
        <details className={more}>
          <summary>Remove email</summary>
          <p className="mt-2 text-xs text-muted">Without an email you cannot reset a forgotten password.</p>
          <Form danger submit="Remove email" fields={[password]} onSubmit={(v) => run({ type: 'removeEmail', password: v.password })} />
        </details>
      </Panel>
    );
  }
  return (
    <Panel className="col-span-2">
      <Steps at={1} />
      <h2 className="text-[15px] font-bold">Add your email (optional)</h2>
      <p className="mb-3 mt-1 text-sm text-muted">
        It is the only way to reset a forgotten password. We send a code, and the email is saved only after you type it in.
      </p>
      <div className="max-w-xs">{sendTo('Send code', 'Email')}</div>
    </Panel>
  );
}

function SignedIn({ account, run }: { account: AccountStatus; run: RunAccount }) {
  const password: Field = { name: 'password', label: 'Your password', type: 'password' };
  return (
    <div className="grid grid-cols-2 gap-3">
      <EmailPanel account={account} run={run} />
      <Panel title="Change username">
        <Form submit="Change username"
          fields={[{ name: 'username', label: 'New username (3 to 16 letters, numbers or _)' }, password]}
          onSubmit={(v) => run({ type: 'changeUsername', username: v.username, password: v.password })} />
      </Panel>
      <Panel title="Change password">
        <Form submit="Change password"
          fields={[{ name: 'password', label: 'Current password', type: 'password' }, { name: 'next', label: 'New password', type: 'password' }]}
          onSubmit={(v) => run({ type: 'changePassword', password: v.password, newPassword: v.next })} />
      </Panel>
      <Panel title="Sign out">
        <div className="flex gap-2">
          <Button onClick={() => void run({ type: 'signOut', everywhere: false })}>Sign out</Button>
          <Button onClick={() => void run({ type: 'signOut', everywhere: true })}>Sign out all devices</Button>
        </div>
      </Panel>
      <Panel title="Delete account">
        <p className="mb-2 text-sm text-muted">Removes your username, email, skin link and sessions. This cannot be undone.</p>
        <div className="max-w-xs">
          <Form danger submit="Delete my account" fields={[password]} onSubmit={(v) => run({ type: 'deleteAccount', password: v.password })} />
        </div>
      </Panel>
    </div>
  );
}

export function Account({ account, run }: { account: AccountStatus; run: RunAccount }) {
  let content: ReactNode;

  if (!account.configured) {
    content = (
      <Panel title="Skin accounts are not switched on yet" className="mx-auto w-[460px]">
        <p className="text-sm text-muted">
          The skin server has not been put online. Once it is (see docs/setup-server.md), you can create an account here.
        </p>
        <p className="mt-3 text-sm text-muted">
          To play the game you sign in with Microsoft inside the official Minecraft Launcher. Open it yourself after pressing Play.
        </p>
      </Panel>
    );
  } else {
    content = account.username ? <SignedIn account={account} run={run} /> : <SignedOut run={run} />;
  }

  return <Page title={account.username ? `Skin account: ${account.username}` : 'Skin account'}>{content}</Page>;
}
