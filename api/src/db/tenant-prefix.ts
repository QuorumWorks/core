import {
  OperationNodeTransformer,
  type KyselyPlugin,
  type QueryResult,
  type RootOperationNode,
  type UnknownRow,
} from 'kysely'
import type { TableNode } from 'kysely'
import type { ReferenceNode } from 'kysely'

/** Logical application tables whose physical names can be tenant-prefixed. */
export const CORE_TABLE_NAMES = [
  'elections',
  'ballots',
  'questions',
  'options',
  'properties',
  'proxy_assignments',
  'proxy_audit_log',
  'votes',
  'admins',
  'magic_links',
  'sessions',
  'voter_verifications',
  'result_official_codes',
  'election_checkins',
  'qw_migrations',
] as const

export type CoreTableName = (typeof CORE_TABLE_NAMES)[number]

const coreTableNameSet: ReadonlySet<string> = new Set(CORE_TABLE_NAMES)

/**
 * Validate a persisted tenant table prefix. Generate prefixes from an immutable
 * organization id and persist the result; never derive this value from a slug.
 */
export function validateTenantTablePrefix(prefix: string): string {
  if (!/^[a-z][a-z0-9]{2,23}_$/.test(prefix)) {
    throw new Error('Invalid tenant table prefix')
  }
  return prefix
}

export function tenantTableName(table: string, prefix: string): string {
  const safePrefix = validateTenantTablePrefix(prefix)
  if (!coreTableNameSet.has(table)) throw new Error(`Unknown core table: ${table}`)
  return `${safePrefix}${table}`
}

class TenantTableNameTransformer extends OperationNodeTransformer {
  constructor(private readonly prefix: string) {
    super()
  }

  protected override transformTable(
    node: TableNode,
    queryId?: Parameters<OperationNodeTransformer['transformNode']>[1],
  ): TableNode {
    const transformed = super.transformTable(node, queryId)
    const name = transformed.table.identifier.name
    if (!coreTableNameSet.has(name)) return transformed

    return {
      ...transformed,
      table: {
        ...transformed.table,
        identifier: { ...transformed.table.identifier, name: `${this.prefix}${name}` },
      },
    }
  }

  protected override transformReference(
    node: ReferenceNode,
    queryId?: Parameters<OperationNodeTransformer['transformNode']>[1],
  ): ReferenceNode {
    // `super` transforms the reference's TableNode as well, ensuring qualified
    // columns in joins compile against the physical prefixed table name.
    return super.transformReference(node, queryId)
  }
}

/**
 * Rewrite Kysely table nodes from logical core names to one tenant's physical
 * table names. Raw SQL fragments are opaque to Kysely and must use
 * `tenantTableName` explicitly or be expressed with Kysely query builders.
 */
export function createTenantTablePrefixPlugin(prefix: string): KyselyPlugin {
  const safePrefix = validateTenantTablePrefix(prefix)

  return {
    transformQuery(args): RootOperationNode {
      // OperationNodeTransformer maintains a traversal stack, so keep it
      // request/query-local instead of sharing mutable state across queries.
      return new TenantTableNameTransformer(safePrefix).transformNode(
        args.node,
        args.queryId,
      ) as RootOperationNode
    },
    async transformResult(args): Promise<QueryResult<UnknownRow>> {
      return args.result
    },
  }
}
