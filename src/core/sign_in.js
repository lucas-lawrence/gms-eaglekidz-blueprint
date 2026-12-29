/**
 * Sign-in with an emailed code, for APP.signIn: 'email_code'.
 *
 * When the app runs as its owner, Google hides Gmail visitors' addresses but
 * still gives each one a private key. A code proves which address a visitor
 * can read, and the app then remembers that address for their key.
 */
const CODE_MINUTES_ = 10;
const CODE_TRIES_ = 5;
const CODES_PER_HOUR_ = 5;
const SIGN_IN_DAYS_ = 30;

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

  const { user, code } = withLock_(() => {
    // Limits guesses, and emails sent to someone who didn't ask for them.
    const allowed = countUse_(`sent:${visitor}`, CODES_PER_HOUR_) && countUse_(`sent:${digest_(email)}`, CODES_PER_HOUR_);
    if (!allowed) throw refusal_('Too many codes were requested. Try again in an hour.');
    if (MailApp.getRemainingDailyQuota() < 1) {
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
    MailApp.sendEmail({
      to: cleanEmail_(user.email),
      name: APP.name,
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

    const store = PropertiesService.getScriptProperties();
    removeOldSignIns_(store);
    store.setProperty(`sign-in:${visitor}`, JSON.stringify({
      userId: user.id, email: pending.email, expires: Date.now() + SIGN_IN_DAYS_ * 86400000,
    }));
  });
}

/** Returns who this visitor signed in as, or null. */
function rememberedUser_() {
  const visitor = visitorKey_();
  const signIn = readJson_(PropertiesService.getScriptProperties().getProperty(`sign-in:${visitor}`));
  if (!signIn || !(signIn.expires > Date.now())) return null;

  // Checked on every request, so turning a user off or changing their email works at once.
  const user = findUser_(signIn.email);
  return user && user.id === signIn.userId ? { ...user, signedInWithCode: true } : null;
}

function signOut_() {
  PropertiesService.getScriptProperties().deleteProperty(`sign-in:${visitorKey_()}`);
}

/** Forgets every visitor who signed in as this user. */
function endSignIns_(userId) {
  const store = PropertiesService.getScriptProperties();
  Object.entries(store.getProperties()).forEach(([name, value]) => {
    const signIn = name.startsWith('sign-in:') && readJson_(value);
    if (signIn && signIn.userId === userId) store.deleteProperty(name);
  });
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

function removeOldSignIns_(store) {
  Object.entries(store.getProperties()).forEach(([name, value]) => {
    if (!name.startsWith('sign-in:')) return;
    const signIn = readJson_(value);
    if (!signIn || !(signIn.expires > Date.now())) store.deleteProperty(name);
  });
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
