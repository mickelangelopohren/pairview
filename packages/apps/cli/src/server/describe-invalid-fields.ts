import type { ErrorDetail } from '@pairview/shared';
import type { FastifyError } from 'fastify';

type Violation = NonNullable<FastifyError['validation']>[number];

export function describeInvalidFields(error: Error): readonly ErrorDetail[] {
  const { validation = [] } = error as Partial<FastifyError>;

  return validation.map(describeViolation);
}

function describeViolation(violation: Violation): ErrorDetail {
  const { message = 'is not valid' } = violation;

  return { field: findField(violation), message };
}

// A missing or unknown field is reported on the object around it, with its name in the params.
function findField({ instancePath, params }: Violation): string {
  const name = params.missingProperty ?? params.additionalProperty;
  const path = instancePath.split('/').slice(1);
  const fullPath = typeof name === 'string' ? [...path, name] : path;

  return fullPath.join('.');
}
