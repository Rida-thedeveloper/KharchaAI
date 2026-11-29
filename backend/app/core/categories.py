"""Category normalization utility for KharchaAI.

Bridges React Native mobile client lowercase/kebab values with backend Enum definitions.
For example: 'groceries' -> ExpenseCategory.GROCERIES ('Groceries')
             'fuel' -> ExpenseCategory.TRANSPORT ('Fuel & Transport')
"""

from typing import Optional
from app.models.expense import ExpenseCategory

# Normalization map from common frontend variations to ExpenseCategory
_CATEGORY_NORMALIZATION_MAP = {
    "groceries": ExpenseCategory.GROCERIES,
    "grocery": ExpenseCategory.GROCERIES,
    "electricity": ExpenseCategory.ELECTRICITY,
    "bijli": ExpenseCategory.ELECTRICITY,
    "gas": ExpenseCategory.GAS,
    "sui_gas": ExpenseCategory.GAS,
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


def normalize_category(category_raw: Optional[str]) -> ExpenseCategory:
    """Normalize user or frontend category string to canonical ExpenseCategory Enum.

    Falls back to ExpenseCategory.OTHER if unknown.
    """
    if not category_raw:
        return ExpenseCategory.OTHER

    cleaned = category_raw.strip().lower().replace("_", " ")

    # Direct match in normalization dictionary
    if cleaned in _CATEGORY_NORMALIZATION_MAP:
        return _CATEGORY_NORMALIZATION_MAP[cleaned]

    # Check against enum values case-insensitively
    for cat in ExpenseCategory:
        if cat.value.lower() == cleaned:
            return cat

    return ExpenseCategory.OTHER
