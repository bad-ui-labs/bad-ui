const angularClasses = new Set(['Component', 'Directive', 'Injectable', 'Pipe', 'NgModule']);
const hooks = new Set([
  'ngOnChanges',
  'ngOnInit',
  'ngDoCheck',
  'ngAfterContentInit',
  'ngAfterContentChecked',
  'ngAfterViewInit',
  'ngAfterViewChecked',
  'ngOnDestroy',
]);

const groups = {
  inject: 'injected dependencies',
  io: 'inputs, models and outputs',
  view: 'view queries',
  content: 'content queries',
  field: 'other fields',
  accessor: 'getters and setters',
  constructor: 'constructor',
  hook: 'lifecycle hooks',
  method: 'methods',
  privateMethod: 'private methods',
};
const order = Object.keys(groups);
const signalAlternatives = new Map([
  ['Input', 'input'],
  ['Output', 'output'],
  ['ViewChild', 'viewChild'],
  ['ViewChildren', 'viewChildren'],
  ['ContentChild', 'contentChild'],
  ['ContentChildren', 'contentChildren'],
]);

// Resolve named imports (including aliases), namespace calls and .required().
function angularApi(expression, source) {
  let node = expression;

  while (node?.type === 'MemberExpression' || node?.type === 'CallExpression') {
    if (node.type === 'CallExpression') {
      node = node.callee;
      continue;
    }
    if (node.object.type === 'Identifier') {
      const binding = angularImport(node.object, source);

      if (binding?.type === 'ImportNamespaceSpecifier') return node.property.name;
    }
    node = node.object;
  }
  if (node?.type !== 'Identifier') return;

  return angularImport(node, source)?.imported?.name;
}

function angularImport(identifier, source) {
  for (let scope = source.getScope(identifier); scope; scope = scope.upper) {
    const binding = scope.set.get(identifier.name);

    if (!binding) continue;
    const definition = binding.defs[0];

    if (
      definition?.type === 'ImportBinding' &&
      definition.parent.source.value === '@angular/core'
    ) {
      return definition.node;
    }

    return;
  }
}

function group(member, source) {
  if (member.type === 'PropertyDefinition' || member.type === 'AccessorProperty') {
    switch (angularApi(member.value, source)) {
      case 'inject':
        return 'inject';
      case 'input':
      case 'model':
      case 'output':
        return 'io';
      case 'viewChild':
      case 'viewChildren':
        return 'view';
      case 'contentChild':
      case 'contentChildren':
        return 'content';
      default:
        return 'field';
    }
  }
  if (member.kind === 'get' || member.kind === 'set') return 'accessor';
  if (member.kind === 'constructor') return 'constructor';
  if (hooks.has(member.key.name)) return 'hook';

  return member.accessibility === 'private' || member.key.type === 'PrivateIdentifier'
    ? 'privateMethod'
    : 'method';
}

export default {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: {
      order: 'Move {{name}} ({{group}}) before {{previous}} ({{priorGroup}}).',
      signal: 'Use {{api}}() instead of @{{decorator}}.',
    },
  },
  create(context) {
    const source = context.sourceCode;

    return {
      ClassBody(body) {
        if (
          !body.parent.decorators?.some((d) => angularClasses.has(angularApi(d.expression, source)))
        ) {
          return;
        }
        let previous;

        for (const member of body.body) {
          if (!member.key) continue;
          for (const decorator of member.decorators ?? []) {
            const name = angularApi(decorator.expression, source);
            const api = signalAlternatives.get(name);

            if (api) {
              context.report({
                node: decorator,
                messageId: 'signal',
                data: { decorator: name, api },
              });
            }
          }
          const current = group(member, source);
          const name = source.getText(member.key);

          if (previous && order.indexOf(current) < order.indexOf(previous.group)) {
            context.report({
              node: member.key,
              messageId: 'order',
              data: {
                name,
                group: groups[current],
                previous: previous.name,
                priorGroup: groups[previous.group],
              },
            });
          } else {
            previous = { group: current, name };
          }
        }
      },
    };
  },
};
