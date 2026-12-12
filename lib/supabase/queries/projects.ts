import { cache } from "react"

import { supabase } from "@/lib/supabase/client"
import type { DbProject, QueryResult } from "@/lib/supabase/types"
import type { Project } from "@/types/project"

function toProject(row: DbProject): Project {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    techStack: row.tech_stack,
    architectureHighlights: row.architecture_highlights,
    links: row.links,
    featured: row.featured,
    status: row.status ?? undefined,
    caseStudy: row.case_study ?? [],
  }
}

export const getProjects = cache(async (): Promise<QueryResult<Project[]>> => {
  if (!supabase) {
    return { data: null, error: "Supabase is not configured." }
  }

  const { data, error } = await supabase
    .from("projects")
    // Older CMS schemas omit the optional case study and status columns.
    .select("*")
    .order("sort_order", { ascending: true })

  if (error || !data) {
    console.error("[supabase/projects] fetch failed:", error)
    return { data: null, error: "Failed to load projects." }
  }

  return { data: (data as DbProject[]).map(toProject), error: null }
})
