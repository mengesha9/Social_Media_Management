import Link from "next/link"

import { ArrowLeftIcon, ArrowRightIcon } from "@heroicons/react/24/outline"

import { Indexing } from "@/utils/docs/docs-transforms"

export function FooterNavigationItem({
  page,
  direction,
}: {
  page: Indexing
  direction: "previous" | "next"
}) {
  return (
    <div
      className="group cursor-pointer-important flex flex-row items-end gap-2"
      style={{ cursor: "pointer" }}
    >
      {direction === "previous" && (
        <div className="cursor-pointer-important flex h-5 w-5 flex-row items-center justify-center transition-all duration-100 ease-in-out group-hover:-translate-x-1">
          <ArrowLeftIcon className="h-4 w-4 text-gray-500 group-hover:text-gray-700" />
        </div>
      )}
      <div className="cursor-pointer-important flex flex-col gap-1">
        <span className="cursor-pointer-important text-xs text-gray-500 group-hover:text-gray-700">
          {direction === "previous" ? "Previous" : "Next"}
        </span>
        <span className="cursor-pointer-important text-sm font-medium text-gray-700">
          {page.subpageTitle || page.pageTitle}
        </span>
      </div>
      {direction === "next" && (
        <div className="cursor-pointer-important flex h-5 w-5 flex-row items-center justify-center transition-all duration-100 ease-in-out group-hover:translate-x-1">
          <ArrowRightIcon className="h-4 w-4 text-gray-500 group-hover:text-gray-700" />
        </div>
      )}
    </div>
  )
}

export function FooterNavigation({
  previousPage,
  nextPage,
}: {
  previousPage: Indexing
  nextPage: Indexing
}) {
  return (
    <div className="footer-navigation flex flex-row justify-between">
      {previousPage.pageSlug ? (
        <Link
          href={`/docs/${previousPage.pageSlug ? `/${previousPage.pageSlug}` : ""}${previousPage.subpageSlug ? `/${previousPage.subpageSlug}` : ""}`}
          className="cursor-pointer-important flex min-w-40 flex-col items-start gap-1"
          style={{ cursor: "pointer" }}
        >
          {previousPage.subpageSlug ? (
            <FooterNavigationItem page={previousPage} direction="previous" />
          ) : previousPage.pageSlug ? (
            <FooterNavigationItem page={previousPage} direction="previous" />
          ) : null}
        </Link>
      ) : (
        <div className="w-10" />
      )}
      {nextPage.pageSlug ? (
        <Link
          href={`/docs/${nextPage.pageSlug ? `/${nextPage.pageSlug}` : ""}${nextPage.subpageSlug ? `/${nextPage.subpageSlug}` : ""}`}
          className="cursor-pointer-important flex min-w-40 flex-col items-end gap-1"
          style={{ cursor: "pointer" }}
        >
          {nextPage.subpageSlug ? (
            <FooterNavigationItem page={nextPage} direction="next" />
          ) : nextPage.pageSlug ? (
            <FooterNavigationItem page={nextPage} direction="next" />
          ) : null}
        </Link>
      ) : (
        <div className="w-10" />
      )}
    </div>
  )
}
