# Leaving out one occurrence of a recurring series records its date on the series

**Reason:** a series stays one record, so editing it as a whole still works, and the skip holds for any periodicity. Cutting the series in two around the date breaks a range that repeats every year (both halves would repeat, losing the occurrence every year) and moves the day a monthly series falls on.
**Cost:** it needed a schema change. A device still on the previous version opens the file but shows the skipped occurrences until it updates.
**Rejected:** splitting the series into two records around the skipped date.
