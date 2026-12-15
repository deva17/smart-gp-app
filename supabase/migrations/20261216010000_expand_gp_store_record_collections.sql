alter table public.gp_store_records
  drop constraint if exists gp_store_records_collection_check;

alter table public.gp_store_records
  add constraint gp_store_records_collection_check
  check (
    collection in (
      'transactions',
      'fundOpenings',
      'namuna8',
      'taxPayments',
      'tours',
      'schedules',
      'financeReports'
    )
  );
