import { Text, Tooltip } from "@commercelayer/app-elements"
import {
  type FC,
  type ReactNode,
  type RefObject,
  useLayoutEffect,
  useRef,
  useState,
} from "react"

/**
 * A list of names in a table cell — tags, stock locations — as many as fit the
 * column, comma-separated, and how many more there are ("EU Warehouse, US
 * Warehouse + 2"). Hovering lists them all when some are left out. The first
 * name is always shown: when even that does not fit, it ends in an ellipsis at
 * the column edge, while the count always stays in view. Repeated names are
 * shown once.
 */
export const TableNamesCell: FC<{
  names: Array<string | null | undefined> | null | undefined
}> = ({ names }) => {
  const unique = getUniqueNames(names)
  const cellRef = useRef<HTMLDivElement>(null)
  const measureRef = useRef<HTMLSpanElement>(null)
  const visibleCount = useVisibleCount(cellRef, measureRef, unique)

  if (unique.length === 0) {
    return <Text variant="disabled">&#8212;</Text>
  }

  const hiddenCount = unique.length - visibleCount
  const line = (
    <span className="flex min-w-0">
      <span className="min-w-0 truncate">
        {unique.slice(0, visibleCount).join(", ")}
      </span>
      {hiddenCount > 0 && (
        <span className="shrink-0 whitespace-pre">
          {getHiddenCountLabel(hiddenCount)}
        </span>
      )}
    </span>
  )

  return (
    // The table truncates the direct children of a cell, and `Tooltip` renders
    // its box next to its label: without this wrapper the tooltip would be cut
    // at one line as well. Being fixed-positioned, it is not clipped by the
    // wrapper's own overflow.
    <div ref={cellRef} className="relative">
      {withTooltip(line, unique, hiddenCount)}
      <span
        ref={measureRef}
        aria-hidden="true"
        className="invisible absolute top-0 left-0 whitespace-pre"
      >
        {unique.map((name, index) => (
          <span key={`name-${name}`} data-name-segment>
            {getNameSegment(name, index)}
          </span>
        ))}
        {unique.slice(1).map((_, index) => (
          <span key={`count-${index}`} data-count-segment>
            {getHiddenCountLabel(index + 1)}
          </span>
        ))}
      </span>
    </div>
  )
}

/** The names to show, without empty or repeated ones, in their order. */
function getUniqueNames(
  names: Array<string | null | undefined> | null | undefined,
): string[] {
  return [
    ...new Set(
      (names ?? []).filter(
        (name): name is string => name != null && name !== "",
      ),
    ),
  ]
}

/** A name as it reads in the list: every one but the first after a comma. */
function getNameSegment(name: string, index: number): string {
  if (index === 0) {
    return name
  }
  return `, ${name}`
}

function getHiddenCountLabel(hiddenCount: number): string {
  return ` + ${hiddenCount}`
}

/** The line, with the full list on hover when some names are left out. */
function withTooltip(
  line: ReactNode,
  names: string[],
  hiddenCount: number,
): ReactNode {
  if (hiddenCount === 0) {
    return line
  }
  return (
    <Tooltip
      className="block"
      label={line}
      // the cell's `nowrap` is inherited: the list wraps again in the tooltip
      content={<span className="whitespace-normal">{names.join(", ")}</span>}
    />
  )
}

/**
 * How many names fit the cell, followed by the count of the others. Measured
 * from hidden copies of each name and each count label, again whenever the cell
 * is resized. Never less than one: the first name is truncated instead.
 */
function useVisibleCount(
  cellRef: RefObject<HTMLDivElement | null>,
  measureRef: RefObject<HTMLSpanElement | null>,
  names: string[],
): number {
  const [visibleCount, setVisibleCount] = useState(1)
  const namesKey = names.join("\n")

  useLayoutEffect(() => {
    const cell = cellRef.current
    const measure = measureRef.current
    if (cell == null || measure == null) {
      return
    }

    const update = (): void => {
      setVisibleCount(
        getVisibleCount(
          cell.getBoundingClientRect().width,
          getSegmentWidths(measure, "[data-name-segment]"),
          getSegmentWidths(measure, "[data-count-segment]"),
        ),
      )
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(cell)
    return () => {
      observer.disconnect()
    }
  }, [namesKey])

  return Math.min(visibleCount, Math.max(names.length, 1))
}

function getSegmentWidths(container: HTMLElement, selector: string): number[] {
  return Array.from(container.querySelectorAll(selector)).map(
    (element) => element.getBoundingClientRect().width,
  )
}

/**
 * The most names that fit `available` pixels, with the label counting the
 * others when some are left out. `countWidths[k - 1]` is the width of the label
 * for `k` hidden names.
 */
export function getVisibleCount(
  available: number,
  nameWidths: number[],
  countWidths: number[],
): number {
  let used = 0
  let visible = 1

  for (let count = 1; count <= nameWidths.length; count++) {
    used += nameWidths[count - 1] ?? 0
    const hidden = nameWidths.length - count
    const countWidth = getCountWidth(countWidths, hidden)
    if (used + countWidth > available) {
      break
    }
    visible = count
  }

  return visible
}

function getCountWidth(countWidths: number[], hidden: number): number {
  if (hidden === 0) {
    return 0
  }
  return countWidths[hidden - 1] ?? 0
}
