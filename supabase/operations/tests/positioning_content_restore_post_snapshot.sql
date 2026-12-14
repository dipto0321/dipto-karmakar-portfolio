update public.hero_content as target
set title = snapshot.title,
    headline = snapshot.headline,
    tagline = snapshot.tagline,
    availability = snapshot.availability
from positioning_backup_20261213000001.hero_content_after as snapshot
where target.id = snapshot.id;

update public.about_content as target
set heading = snapshot.heading,
    body = snapshot.body
from positioning_backup_20261213000001.about_content_after as snapshot
where target.id = snapshot.id;

update public.experiences as target
set role = snapshot.role,
    impact = snapshot.impact
from positioning_backup_20261213000001.experiences_after as snapshot
where target.id = snapshot.id;

update public.projects as target
set featured = snapshot.featured,
    sort_order = snapshot.sort_order
from positioning_backup_20261213000001.projects_after as snapshot
where target.id = snapshot.id;
