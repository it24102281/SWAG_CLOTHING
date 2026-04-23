export const MIN_REVIEW_LENGTH = 5;
export const MAX_REVIEW_LENGTH = 500;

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

export const normalizeReviewText = (input = '') => {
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

export const detectOffensiveWords = (input = '') => {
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

export const cleanOffensiveText = (input = '') => {
  let cleaned = String(input);

  BAD_WORD_PATTERNS.forEach((entry) => {
    cleaned = cleaned.replace(entry.obfuscationRegex, (match, prefix = '', suffix = '') => {
      return `${prefix}****${suffix}`;
    });
    cleaned = cleaned.replace(entry.boundaryRegex, '****');
  });

  return cleaned;
};

export const validateReviewForm = ({ rating, reviewText }) => {
  const errors = {
    rating: '',
    reviewText: '',
  };

  if (rating === undefined || rating === null || rating === '' || Number(rating) < 1 || Number(rating) > 5) {
    errors.rating = 'Rating is required';
  }

  const normalized = normalizeReviewText(reviewText);
  const text = normalized.trimmedText;

  if (!text) {
    errors.reviewText = 'Review is required';
  } else if (text.length < MIN_REVIEW_LENGTH) {
    errors.reviewText = 'Review must be at least 5 characters';
  } else if (text.length > MAX_REVIEW_LENGTH) {
    errors.reviewText = 'Review cannot exceed 500 characters';
  } else if (URL_REGEX.test(text)) {
    errors.reviewText = 'Links are not allowed in reviews';
  } else if (REPEATED_WORD_REGEX.test(normalized.normalizedForBoundary)) {
    errors.reviewText = 'Please avoid repeated spam-like content in your review';
  } else if (detectOffensiveWords(text).containsOffensive) {
    errors.reviewText = 'Please use respectful language in your review';
  }

  return {
    valid: !errors.rating && !errors.reviewText,
    errors,
    cleanedText: text,
  };
};

export const runAIModeration = async (_text) => {
  return { flagged: false, reason: null };
};
