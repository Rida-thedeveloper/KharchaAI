"""Currency and financial precision utilities for KharchaAI.

Provides strict conversion between PKR (Decimal) and Paisa (Integer minor unit).
Guarantees zero floating-point calculation drift and rejects excessive precision.
"""

from decimal import Decimal, ROUND_HALF_UP, InvalidOperation
from typing import Union

PAISA_PER_PKR = Decimal("100")
MAX_PKR_AMOUNT = Decimal("10000000000")  # 10 Billion PKR safety boundary


def pkr_to_paisa(val: Union[Decimal, str, int, float], allow_zero: bool = False) -> int:
    """Convert PKR amount to integer paisa.
    
    Rules:
    - Must be a valid numerical value.
    - Cannot have more than 2 decimal places (no fractional paisa).
    - Must be positive (> 0, or >= 0 if allow_zero=True).
    - Must not exceed MAX_PKR_AMOUNT.
    
    Examples:
        100.00 -> 10000
        1250.50 -> 125050
        14850.75 -> 1485075
    """
    if val is None:
        raise ValueError("Amount cannot be None")

    try:
        # Convert float through str to avoid binary float artifacts
        d_val = Decimal(str(val))
    except (InvalidOperation, TypeError, ValueError) as exc:
        raise ValueError(f"Invalid monetary value: '{val}'") from exc

    # Check for NaN or Infinity
    if not d_val.is_finite():
        raise ValueError(f"Monetary value must be finite: '{val}'")

    # Sign check
    if allow_zero:
        if d_val < Decimal("0"):
            raise ValueError(f"Amount cannot be negative: PKR {d_val}")
    else:
        if d_val <= Decimal("0"):
            raise ValueError(f"Amount must be strictly positive: PKR {d_val}")

    if d_val > MAX_PKR_AMOUNT:
        raise ValueError(f"Amount exceeds maximum allowed limit of PKR {MAX_PKR_AMOUNT}: PKR {d_val}")

    # Check decimal precision: exponent cannot be less than -2
    # e.g., Decimal('10.55').as_tuple().exponent is -2 (valid)
    # Decimal('10.555').as_tuple().exponent is -3 (invalid: fractional paisa)
    tuple_exp = d_val.as_tuple().exponent
    if isinstance(tuple_exp, int) and tuple_exp < -2:
        # If there are trailing zeros like Decimal('10.500'), normalize first
        normalized = d_val.normalize()
        norm_exp = normalized.as_tuple().exponent
        if isinstance(norm_exp, int) and norm_exp < -2:
            raise ValueError(
                f"Excessive decimal precision in '{val}'. "
                f"Pakistani Rupee does not support fractions smaller than 1 paisa (2 decimal places)."
            )

    paisa_dec = (d_val * PAISA_PER_PKR).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    return int(paisa_dec)


def paisa_to_pkr(paisa: int) -> Decimal:
    """Convert integer paisa to PKR Decimal with exactly 2 decimal places."""
    if not isinstance(paisa, int):
        raise TypeError(f"Paisa must be an integer, got {type(paisa).__name__}")
    if paisa < 0:
        raise ValueError(f"Paisa cannot be negative: {paisa}")
    
    return (Decimal(paisa) / PAISA_PER_PKR).quantize(Decimal("0.01"))


def paisa_to_pkr_float(paisa: int) -> float:
    """Convert integer paisa to float for JSON API serialization."""
    return float(paisa_to_pkr(paisa))
