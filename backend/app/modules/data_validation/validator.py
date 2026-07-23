import pandas as pd
from typing import Optional
from app.schemas.schemas import DataValidationResult
from app.core.logging import get_logger

logger = get_logger("data_validation")


class DataValidator:
    VALID_TYPES = {"csv", "excel", "json"}

    def __init__(self):
        self.errors: list[dict] = []
        self.warnings: list[dict] = []

    async def validate(self, file_path: str, source_type: str, schema: Optional[dict] = None) -> DataValidationResult:
        if source_type not in self.VALID_TYPES:
            return DataValidationResult(
                is_valid=False, total_rows=0, valid_rows=0,
                errors=[{"type": "invalid_source", "message": f"Unsupported type: {source_type}"}],
                warnings=[], schema_matches=False,
            )

        try:
            df = self._load_data(file_path, source_type)
        except Exception as e:
            logger.error("load_failed", path=file_path, error=str(e))
            return DataValidationResult(
                is_valid=False, total_rows=0, valid_rows=0,
                errors=[{"type": "load_error", "message": str(e)}],
                warnings=[], schema_matches=False,
            )

        total_rows = len(df)
        self.errors = []
        self.warnings = []

        self._check_missing_fields(df)
        self._check_duplicates(df)
        self._check_invalid_values(df)
        self._check_outdated_data(df)

        schema_matches = True
        if schema:
            schema_matches = self._validate_schema(df, schema)

        valid_rows = total_rows - len([e for e in self.errors if e.get("type") == "row_invalid"])

        return DataValidationResult(
            is_valid=len(self.errors) == 0,
            total_rows=total_rows,
            valid_rows=max(0, valid_rows),
            errors=self.errors,
            warnings=self.warnings,
            schema_matches=schema_matches,
        )

    def _load_data(self, path: str, source_type: str) -> pd.DataFrame:
        if source_type == "csv":
            return pd.read_csv(path)
        elif source_type == "excel":
            return pd.read_excel(path)
        elif source_type == "json":
            return pd.read_json(path)
        raise ValueError(f"Unknown type: {source_type}")

    def _check_missing_fields(self, df: pd.DataFrame):
        missing_pct = df.isnull().mean() * 100
        for col, pct in missing_pct.items():
            if pct > 0:
                self.warnings.append({
                    "type": "missing_values",
                    "column": col,
                    "percentage": round(pct, 2),
                })
            if pct > 50:
                self.errors.append({
                    "type": "critical_missing",
                    "column": col,
                    "message": f"Column '{col}' has {pct:.1f}% missing values",
                })

    def _check_duplicates(self, df: pd.DataFrame):
        dup_count = df.duplicated().sum()
        if dup_count > 0:
            self.warnings.append({
                "type": "duplicates",
                "count": int(dup_count),
                "percentage": round(dup_count / len(df) * 100, 2),
            })

    def _check_invalid_values(self, df: pd.DataFrame):
        for col in df.select_dtypes(include=["object"]).columns:
            if df[col].str.strip().eq("").any():
                empty_count = df[col].str.strip().eq("").sum()
                self.warnings.append({
                    "type": "empty_strings",
                    "column": col,
                    "count": int(empty_count),
                })

    def _check_outdated_data(self, df: pd.DataFrame):
        date_cols = [col for col in df.columns if "date" in col.lower() or "time" in col.lower()]
        for col in date_cols:
            try:
                dates = pd.to_datetime(df[col], errors="coerce")
                if dates.notna().any():
                    max_age_days = (pd.Timestamp.now() - dates.max()).days
                    if max_age_days > 365:
                        self.warnings.append({
                            "type": "outdated_data",
                            "column": col,
                            "max_age_days": max_age_days,
                            "message": f"Data in '{col}' is over {max_age_days} days old",
                        })
            except Exception:
                pass

    def _validate_schema(self, df: pd.DataFrame, schema: dict) -> bool:
        expected_cols = set(schema.get("columns", []))
        actual_cols = set(df.columns)
        missing = expected_cols - actual_cols
        if missing:
            self.errors.append({
                "type": "schema_mismatch",
                "missing_columns": list(missing),
                "message": f"Missing columns: {', '.join(missing)}",
            })
            return False
        return True
