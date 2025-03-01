import Link from "next/link"

import { ArrowLeftIcon, ArrowRightIcon } from "@heroicons/react/24/outline"

import { Indexing } from "@/lib/utils/docs-transforms"

export function FooterNavigationItem({
  page,
  direction,
}: {
  page: Indexing
  direction: "previous" | "next"
}) {
  return (
    <div
      className="group flex flex-row items-end gap-2 cursor-pointer-important"
      style={{ cursor: "pointer" }}
    >
      {direction === "previous" && (
        <div className="flex flex-row items-center justify-center w-5 h-5 group-hover:-translate-x-1 transition-all ease-in-out duration-100 cursor-pointer-important">
          <ArrowLeftIcon className="w-4 h-4 text-gray-500 group-hover:text-gray-700" />
        </div>
      )}
      <div className="flex flex-col gap-1 cursor-pointer-important">
        <span className="text-xs text-gray-500 group-hover:text-gray-700 cursor-pointer-important">
          {direction === "previous" ? "Previous" : "Next"}
        </span>
        <span className="text-sm font-medium text-gray-700 cursor-pointer-important">
          {page.subpageTitle || page.pageTitle}
        </span>
      </div>
      {direction === "next" && (
        <div className="flex flex-row items-center justify-center w-5 h-5 group-hover:translate-x-1 transition-all ease-in-out duration-100 cursor-pointer-important">
          <ArrowRightIcon className="w-4 h-4 text-gray-500 group-hover:text-gray-700" />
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
    <div className="flex flex-row justify-between footer-navigation">
      {previousPage.pageSlug ? (
        <Link
          href={`/docs/${previousPage.pageSlug ? `/${previousPage.pageSlug}` : ""}${previousPage.subpageSlug ? `/${previousPage.subpageSlug}` : ""}`}
          className="flex flex-col items-start gap-1 min-w-40 cursor-pointer-important"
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
          className="flex flex-col items-end gap-1 min-w-40 cursor-pointer-important"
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
