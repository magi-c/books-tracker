import type { AuthApi } from '../api/auth';
import { ApiError } from '../api/http';
import type { Credentials, User } from '../types';

type Method = keyof AuthApi;

interface FakeAuthOptions {
  /** Accounts that already exist on the "server". */
  accounts?: Credentials[];
  /** Email of the account whose session cookie the browser already has. */
  loggedInAs?: string;
}

/**
 * In-memory stand-in for the /auth routes, with the same rules: emails ignore
 * case, a taken email gives a 409, a wrong email or password gives a 401 with
 * one message. `currentUser` is whoever the session cookie belongs to.
 */
export class FakeAuthApi implements AuthApi {
  currentUser: User | null = null;
  private accounts = new Map<string, { password: string; user: User }>();
  private nextId = 1;
  private failures = new Map<Method, ApiError>();

  constructor({ accounts = [], loggedInAs }: FakeAuthOptions = {}) {
    for (const credentials of accounts) this.addAccount(credentials);
    if (loggedInAs) this.currentUser = this.accounts.get(loggedInAs.toLowerCase())?.user ?? null;
  }

  /** Emails of all accounts, to check what register stored. */
  get emails(): string[] {
    return [...this.accounts.keys()];
  }

  failNext(method: Method, message = 'The server is having a bad day.', status = 500) {
    this.failures.set(method, new ApiError(message, status));
  }

  private throwIfFailing(method: Method) {
    const failure = this.failures.get(method);
    if (failure === undefined) return;
    this.failures.delete(method);
    throw failure;
  }

  private addAccount({ email, password }: Credentials): User {
    const user = { id: this.nextId++, email: email.toLowerCase() };
    this.accounts.set(user.email, { password, user });
    return user;
  }

  async me(): Promise<User | null> {
    this.throwIfFailing('me');
    return this.currentUser && { ...this.currentUser };
  }

  async register(credentials: Credentials): Promise<User> {
    this.throwIfFailing('register');
    if (this.accounts.has(credentials.email.toLowerCase())) {
      throw new ApiError('An account with this email already exists.', 409);
    }
    this.currentUser = this.addAccount(credentials);
    return { ...this.currentUser };
  }

  async login({ email, password }: Credentials): Promise<User> {
    this.throwIfFailing('login');
    const account = this.accounts.get(email.toLowerCase());
    if (!account || account.password !== password) {
      throw new ApiError('Incorrect email or password.', 401);
    }
    this.currentUser = account.user;
    return { ...account.user };
  }

  async logout(): Promise<void> {
    this.throwIfFailing('logout');
    this.currentUser = null;
  }
}
