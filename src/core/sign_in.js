/**
 * Sign-in with an emailed code, for APP.signIn: 'email_code'.
 *
 * When the app runs as its owner, Google hides Gmail visitors' addresses but
 * still gives each one a private key. A code proves which address a visitor
 * can read, and the app then remembers that address for their key. A visitor can
 * have several accounts remembered, and switch between them.
 */
const CODE_MINUTES_ = 10;
const CODE_TRIES_ = 5;
const CODES_PER_HOUR_ = 5;
const SIGN_IN_DAYS_ = 30;
const ACCOUNTS_REMEMBERED_ = 5;

function usesEmailCode_() {
  return APP.requireUser !== false && APP.signIn === 'email_code';
}

/** Emails a code to an active user. The answer is the same for any other address. */
function sendSignInCode_(typedEmail) {
  const visitor = visitorKey_();
  const email = cleanEmail_(typedEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw validationError_('Sign in', { email: 'is not valid' });
  }

  const canSend = checkEmailWorks_();
  const { user, code } = withLock_(() => {
    // Limits guesses, and emails sent to someone who didn't ask for them.
    const allowed = countUse_(`sent:${visitor}`, CODES_PER_HOUR_) && countUse_(`sent:${digest_(email)}`, CODES_PER_HOUR_);
    if (!allowed) throw refusal_('Too many codes were requested. Try again in an hour.');
    if (!canSend) {
      throw refusal_('This app has reached its daily email limit. Try again tomorrow, or tell the person who runs it.');
    }

    const pending = {
      userId: null, email, code: null, tries: 0, expires: Date.now() + CODE_MINUTES_ * 60000,
    };
    const found = findUser_(email);
    const newCode = found ? randomCode_() : null;
    if (found) Object.assign(pending, { userId: found.id, code: digest_(`${visitor}:${newCode}`) });
    savePending_(visitor, pending);
    return { user: found, code: newCode };
  });

  if (!user) return;
  try {
    sendEmail_({
      to: cleanEmail_(user.email),
      subject: `Your sign-in code for ${APP.name}`,
      body: [
        `${code} is your sign-in code for ${APP.name}.`,
        `Enter it in the app within ${CODE_MINUTES_} minutes. Don't share it with anyone, even if they say they run the app.`,
        'If you didn\'t ask for this code, you can ignore this email.',
      ].join('\n\n'),
    });
  } catch (error) {
    console.error(`Could not send a sign-in code: ${error && error.message}`);
    throw refusal_('The code could not be sent. Try again later, or tell the person who runs this app.');
  }
}

/** Returns false at the daily limit. Stops if the owner has not allowed emails. */
function checkEmailWorks_() {
  try {
    return canSendEmail_();
  } catch (error) {
    console.error(`Sign-in codes can't be sent. Run setupDatabase and allow every permission. ${error && error.message}`);
    throw refusal_('This app isn\'t allowed to send emails yet. Tell the person who runs it.');
  }
}

/** Signs the visitor in if the code is right. Each code works once. */
function checkSignInCode_(typedCode) {
  const visitor = visitorKey_();
  const code = String(typedCode || '').replace(/\s/g, '');

  withLock_(() => {
    const pending = pendingCode_(visitor);
    if (!pending) throw refusal_('This code has expired. Ask for a new one.');

    const isRight = Boolean(pending.code) && pending.code === digest_(`${visitor}:${code}`);
    if (!isRight) {
      pending.tries += 1;
      savePending_(visitor, pending);
      if (pending.tries >= CODE_TRIES_) throw refusal_('Too many wrong codes. Ask for a new one.');
      throw validationError_('Sign in', { code: 'is not right. Check the newest email' });
    }

    CacheService.getScriptCache().remove(`code:${visitor}`);
    const user = findUser_(pending.email);
    if (!user || user.id !== pending.userId) throw refusal_('This account can no longer use the app.');

    removeOldSignIns_();
    const newest = { userId: user.id, email: pending.email, expires: Date.now() + SIGN_IN_DAYS_ * 86400000 };
    const others = signIns_(visitor).accounts.filter((account) => account.userId !== user.id);
    saveSignIns_(visitor, { current: user.id, accounts: [newest, ...others].slice(0, ACCOUNTS_REMEMBERED_) });
  });
}

/** Returns who this visitor signed in as, or null. */
function rememberedUser_() {
  if (!Session.getTemporaryActiveUserKey()) return null;
  const { current, accounts } = signIns_(visitorKey_());
  const user = userFor_(accounts.find((account) => account.userId === current));
  return user && { ...user, signedInWithCode: true };
}

/**
 * Checked on every request, so turning a user off or changing their email
 * works at once.
 */
function userFor_(account) {
  const user = account ? findUser_(account.email) : null;
  return user && user.id === account.userId ? user : null;
}

/** The accounts a visitor can switch to without a new code, as { id, email }. */
function otherAccounts_(user) {
  if (!Session.getTemporaryActiveUserKey()) return [];
  const others = signIns_(visitorKey_()).accounts
    .filter((account) => !user || account.userId !== user.id)
    .map(({ userId, email }) => ({ id: userId, email }));

  // The account Google shares with the app, which is usually only the owner's.
  const google = user && user.signedInWithCode ? findUser_(Session.getActiveUser().getEmail()) : null;
  if (google && google.id !== user.id && !others.some(({ id }) => id === google.id)) {
    others.push({ id: google.id, email: google.email });
  }
  return others;
}

/** Changes to an account that this visitor has already proved is theirs. */
function switchAccount_(userId) {
  const visitor = visitorKey_();
  withLock_(() => {
    const { accounts } = signIns_(visitor);
    const google = findUser_(Session.getActiveUser().getEmail());
    if (google && google.id === userId) {
      // Without a current sign-in, the app uses the account Google shares.
      saveSignIns_(visitor, { current: null, accounts });
      return;
    }
    if (!userFor_(accounts.find((account) => account.userId === userId))) {
      throw refusal_('This account needs a new code. Choose "Use another account".');
    }
    saveSignIns_(visitor, { current: userId, accounts });
  });
}

/** Forgets the current account. Others stay remembered. */
function signOut_() {
  const visitor = visitorKey_();
  withLock_(() => {
    const { current, accounts } = signIns_(visitor);
    saveSignIns_(visitor, { current: null, accounts: accounts.filter(({ userId }) => userId !== current) });
  });
}

/** Forgets this user for every visitor who signed in as them. */
function endSignIns_(userId) {
  withLock_(() => forEachVisitor_((visitor) => {
    const { current, accounts } = signIns_(visitor);
    if (!accounts.some((account) => account.userId === userId)) return;
    saveSignIns_(visitor, {
      current: current === userId ? null : current,
      accounts: accounts.filter((account) => account.userId !== userId),
    });
  }));
}

function removeOldSignIns_() {
  forEachVisitor_((visitor) => {
    if (!signIns_(visitor).accounts.length) saveSignIns_(visitor, { accounts: [] });
  });
}

/** A visitor's accounts that have not expired, and which one they are using. */
function signIns_(visitor) {
  const saved = readJson_(PropertiesService.getScriptProperties().getProperty(`sign-in:${visitor}`)) || {};
  const accounts = (saved.accounts || []).filter((account) => account.expires > Date.now());
  return { current: saved.current || null, accounts };
}

function saveSignIns_(visitor, signIns) {
  const store = PropertiesService.getScriptProperties();
  if (signIns.accounts.length) store.setProperty(`sign-in:${visitor}`, JSON.stringify(signIns));
  else store.deleteProperty(`sign-in:${visitor}`);
}

function forEachVisitor_(callback) {
  PropertiesService.getScriptProperties().getKeys()
    .filter((name) => name.startsWith('sign-in:'))
    .forEach((name) => callback(name.slice('sign-in:'.length)));
}

/** The code this visitor still has to enter, or null. */
function pendingCode_(visitor) {
  const pending = readJson_(CacheService.getScriptCache().get(`code:${visitor}`));
  return pending && pending.expires > Date.now() && pending.tries < CODE_TRIES_ ? pending : null;
}

function savePending_(visitor, pending) {
  const seconds = Math.max(1, Math.ceil((pending.expires - Date.now()) / 1000));
  CacheService.getScriptCache().put(`code:${visitor}`, JSON.stringify(pending), seconds);
}

/** Counts one use and returns whether it is within the limit for this hour. */
function countUse_(name, limit) {
  const cache = CacheService.getScriptCache();
  const saved = readJson_(cache.get(name));
  const uses = saved && saved.until > Date.now() ? saved : { count: 0, until: Date.now() + 3600000 };
  if (uses.count >= limit) return false;
  uses.count += 1;
  cache.put(name, JSON.stringify(uses), Math.max(1, Math.ceil((uses.until - Date.now()) / 1000)));
  return true;
}

/** Google's key for this visitor and this script. It changes every 30 days. */
function visitorKey_() {
  const key = Session.getTemporaryActiveUserKey();
  // Without a key, every such visitor would share one sign-in.
  if (!key) throw refusal_('Google did not identify your account. Sign in to Google, then open the app again.');
  return digest_(key);
}

/** Six digits from Google's secure random ids. Math.random can be predicted. */
function randomCode_() {
  const number = parseInt(digest_(Utilities.getUuid() + Utilities.getUuid()).slice(0, 12), 16);
  return String(number % 1000000).padStart(6, '0');
}

function digest_(text) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8)
    .map((byte) => (byte & 255).toString(16).padStart(2, '0'))
    .join('');
}

function readJson_(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    return null;
  }
}

/** Stops a form with a message that is safe to show. */
function refusal_(message) {
  return namedError_('Refused', message);
}
