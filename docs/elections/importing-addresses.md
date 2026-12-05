# Importing addresses

In the election workspace, open **Addresses**, choose the add/import action, and select a CSV or Excel workbook. For Excel, the first worksheet is used. Map the property-address column and any optional columns for mailing address, homeowner name, email, phone, and good standing.

Email and phone cells can contain multiple comma-separated values. You may map one source column to both contact fields. The original source row is retained on each property as JSON, keyed by the first row's headers. Blank or repeated headers are given unique names.

The import preview lists new or changed records and the values that will change. Existing properties match without regard to letter case or repeated whitespace. Mapped fields update; unmapped fields remain unchanged. Duplicate rows in one file are skipped. CSV and XLSX files can contain up to 5,000 rows and be up to 10 MB. Split larger lists into separate imports.

For good standing, recognized text includes `yes/no`, `true/false`, `1/0`, `good`, `current`, `eligible`, `delinquent`, and `blocked`. You can also map a numeric range; blank, non-numeric, and out-of-range values are ineligible. For a column that describes delinquency, choose the option that treats the values as a voting block. Review flagged unrecognized values before importing.

Direct address selection on an open ballot asks the voter for an email or phone already stored for that property. A homeowner-specific code can preselect the property instead. Keep contact information current if homeowners will use direct selection.

