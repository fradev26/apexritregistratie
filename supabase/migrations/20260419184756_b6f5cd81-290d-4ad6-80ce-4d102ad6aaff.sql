DELETE FROM public.company_api_credentials
WHERE company_id = '871f1f23-0019-4eac-8670-d517e875d878'
  AND is_active = false;

DELETE FROM public.chiron_test_rides
WHERE company_id = '871f1f23-0019-4eac-8670-d517e875d878';