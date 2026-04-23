const BAD_WORDS = [
  'fuck',
  'fucking',
  'motherfucker',
  'shit',
  'bitch',
  'bastard',
  'dick',
  'slut',
  'whore',
  'asshole',
  'bullshit',
];

const MIN_REVIEW_LENGTH = 5;
const MAX_REVIEW_LENGTH = 500;

const LEET_CHAR_MAP = {
  '0': 'o',
  '1': 'i',
  '2': 'z',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '6': 'g',
  '7': 't',
  '8': 'b',
  '9': 'g',
  '@': 'a',
  '$': 's',
  '!': 'i',
};

const LETTER_VARIANTS = {
  a: 'a4@',
  b: 'b8',
  e: 'e3',
  g: 'g69',
  i: 'i1!|',
  o: 'o0',
  s: 's5$',
  t: 't7+',
  u: 'u*',
  z: 'z2',
};

const URL_REGEX = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|lk|info|biz|me|app|dev)(\/[\w\-./?%&=]*)?)/i;
const REPEATED_WORD_REGEX = /\b([a-z0-9]{2,})\b(?:\s+\1\b){3,}/i;

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeReviewText = (input = '') => {
  const text = String(input);
  const trimmedText = text.trim();

  const lowered = trimmedText
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .split('')
    .map((char) => LEET_CHAR_MAP[char] || char)
    .join('');

  const normalizedForBoundary = lowered
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const compactNormalized = normalizedForBoundary.replace(/\s+/g, '');

  return {
    originalText: text,
    trimmedText,
    lowered,
    normalizedForBoundary,
    compactNormalized,
  };
};

const buildObfuscationRegex = (word) => {
  const pattern = word
    .split('')
    .map((char) => {
      const variants = LETTER_VARIANTS[char] || char;
      return `[${escapeRegex(variants)}]`;
    })
    .join('[^a-z0-9]*');

  return new RegExp(`(^|[^a-z0-9])${pattern}($|[^a-z0-9])`, 'i');
};

const BAD_WORD_PATTERNS = BAD_WORDS.map((word) => ({
  word,
  boundaryRegex: new RegExp(`\\b${escapeRegex(word)}\\b`, 'i'),
  obfuscationRegex: buildObfuscationRegex(word),
}));

const detectOffensiveWords = (input = '') => {
  const normalized = normalizeReviewText(input);

  for (const entry of BAD_WORD_PATTERNS) {
    if (entry.boundaryRegex.test(normalized.normalizedForBoundary)) {
      return { containsOffensive: true, word: entry.word };
    }

    if (normalized.compactNormalized.includes(entry.word)) {
      return { containsOffensive: true, word: entry.word };
    }

    if (entry.obfuscationRegex.test(normalized.lowered)) {
      return { containsOffensive: true, word: entry.word };
    }
  }

  return { containsOffensive: false, word: null };
};

const cleanOffensiveText = (input = '') => {
  let cleaned = String(input);

  BAD_WORD_PATTERNS.forEach((entry) => {
    cleaned = cleaned.replace(entry.obfuscationRegex, (match, prefix = '', suffix = '') => {
      return `${prefix}****${suffix}`;
    });
    cleaned = cleaned.replace(entry.boundaryRegex, '****');
  });

  return cleaned;
};

const isSpamLikeContent = (input = '') => {
  const normalized = normalizeReviewText(input);
  return REPEATED_WORD_REGEX.test(normalized.normalizedForBoundary);
};

const containsUrl = (input = '') => URL_REGEX.test(String(input));

const validateReviewText = (input = '') => {
  const normalized = normalizeReviewText(input);
  const cleanText = normalized.trimmedText;

  if (!cleanText) {
    return { valid: false, message: 'Review is required' };
  }

  if (cleanText.length < MIN_REVIEW_LENGTH) {
    return { valid: false, message: 'Review must be at least 5 characters' };
  }

  if (cleanText.length > MAX_REVIEW_LENGTH) {
    return { valid: false, message: 'Review cannot exceed 500 characters' };
  }

  if (containsUrl(cleanText)) {
    return { valid: false, message: 'Links are not allowed in reviews' };
  }

  if (isSpamLikeContent(cleanText)) {
    return { valid: false, message: 'Please avoid repeated spam-like content in your review' };
  }

  if (detectOffensiveWords(cleanText).containsOffensive) {
    return { valid: false, message: 'Please use respectful language in your review' };
  }

  return { valid: true, message: '' };
};

const validateRating = (rating) => {
  if (rating === undefined || rating === null || rating === '') {
    return { valid: false, message: 'Rating is required' };
  }

  const parsed = Number(rating);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 5) {
    return { valid: false, message: 'Rating must be between 1 and 5 stars' };
  }

  return { valid: true, message: '' };
};

const validateReviewPayload = ({ rating, reviewText }) => {
  const ratingValidation = validateRating(rating);
  if (!ratingValidation.valid) {
    return ratingValidation;
  }

  return validateReviewText(reviewText);
};

const runAIModeration = async (_text) => {
  return { flagged: false, reason: null };
};

module.exports = {
  BAD_WORDS,
  MIN_REVIEW_LENGTH,
  MAX_REVIEW_LENGTH,
  normalizeReviewText,
  detectOffensiveWords,
  cleanOffensiveText,
  isSpamLikeContent,
  containsUrl,
  validateRating,
  validateReviewText,
  validateReviewPayload,
  runAIModeration,
};
