"""Category normalization utility for KharchaAI.

Bridges React Native mobile client lowercase/kebab values with backend Enum definitions.
For example: 'groceries' -> ExpenseCategory.GROCERIES ('Groceries')
             'fuel' -> ExpenseCategory.TRANSPORT ('Fuel & Transport')

Design note:
  normalize_category() is a permissive helper used by the AI extraction pipeline where
  unknown categories are mapped to OTHER without error. Receipt confirmation uses this
  helper but enforces strict rejection of truly unknown values via _CATEGORY_NORMALIZATION_MAP
  and enum value inspection in app.api.receipts.confirm_receipt.
"""

from typing import Optional
from app.models.expense import ExpenseCategory

# Normalization map from common frontend/Urdu/AI variations to ExpenseCategory.
# All keys are lowercased and underscore-substituted (spaces). This map is intentionally
# exported (no leading underscore) so the confirmation endpoint can enumerate valid aliases
# for HTTP 422 error messages.
CATEGORY_NORMALIZATION_MAP = {
    "groceries": ExpenseCategory.GROCERIES,
    "grocery": ExpenseCategory.GROCERIES,
    "electricity": ExpenseCategory.ELECTRICITY,
    "bijli": ExpenseCategory.ELECTRICITY,
    "gas": ExpenseCategory.GAS,
    "sui gas": ExpenseCategory.GAS,
    "water": ExpenseCategory.WATER,
    "paani": ExpenseCategory.WATER,
    "transport": ExpenseCategory.TRANSPORT,
    "fuel": ExpenseCategory.TRANSPORT,
    "petrol": ExpenseCategory.TRANSPORT,
    "fuel & transport": ExpenseCategory.TRANSPORT,
    "education": ExpenseCategory.EDUCATION,
    "school": ExpenseCategory.EDUCATION,
    "fees": ExpenseCategory.EDUCATION,
    "healthcare": ExpenseCategory.HEALTHCARE,
    "health": ExpenseCategory.HEALTHCARE,
    "medical": ExpenseCategory.HEALTHCARE,
    "doctor": ExpenseCategory.HEALTHCARE,
    "home maintenance": ExpenseCategory.MAINTENANCE,
    "maintenance": ExpenseCategory.MAINTENANCE,
    "entertainment": ExpenseCategory.ENTERTAINMENT,
    "other": ExpenseCategory.OTHER,
}

# Keep old private name as alias for backward compatibility with any existing imports
_CATEGORY_NORMALIZATION_MAP = CATEGORY_NORMALIZATION_MAP


def normalize_category(category_raw: Optional[str]) -> ExpenseCategory:
    """Normalize user or frontend category string to canonical ExpenseCategory Enum.

    Supports case-insensitive matching against CATEGORY_NORMALIZATION_MAP (aliases)
    and direct enum value comparison.

    Falls back to ExpenseCategory.OTHER if unknown. Callers that require strict
    rejection of unknown values (e.g. the confirmation endpoint) must check whether
    the returned value is OTHER and whether the input was an intentional "other" alias.
    """
    if not category_raw:
        return ExpenseCategory.OTHER

    cleaned = category_raw.strip().lower().replace("_", " ")

    # Direct match in normalization dictionary
    if cleaned in CATEGORY_NORMALIZATION_MAP:
        return CATEGORY_NORMALIZATION_MAP[cleaned]

    # Check against enum values case-insensitively
    for cat in ExpenseCategory:
        if cat.value.lower() == cleaned:
            return cat

    return ExpenseCategory.OTHER
