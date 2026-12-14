\set ON_ERROR_STOP on
\echo Creating synthetic CMS baseline
\ir positioning_content_fixture.sql
\echo Applying the required showcase migration first
\ir ../../migrations/20261212000001_engineering_showcase.sql
\echo Capturing rollback snapshot
\ir ../20261213000001_positioning_content_backup.sql
\echo Applying the positioning migration
\ir ../../migrations/20261213000001_positioning_content.sql
\ir positioning_content_assertions.sql
\echo Restoring the pre-migration snapshot
\ir ../20261213000001_positioning_content_rollback.sql
\ir positioning_content_rollback_assertions.sql
\echo Reapplying the positioning migration after rollback
\ir ../../migrations/20261213000001_positioning_content.sql
\ir positioning_content_assertions.sql
\echo Staging migration and rollback checks passed
