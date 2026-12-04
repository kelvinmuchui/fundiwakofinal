import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterApplicationsByInstitution,
  getInstitutionStudentCounts,
} from '../lib/institutionStudentStats.ts';

const applications = [
  { _id: '1', applicantName: 'Amina', applicantEmail: 'amina@example.com', institution: 'Nairobi TVET' },
  { _id: '2', applicantName: 'Amina', applicantEmail: 'AMINA@example.com', institution: ' Nairobi   TVET ' },
  { _id: '3', applicantName: 'Brian', applicantEmail: 'brian@example.com', institution: 'Nairobi TVET' },
  { _id: '4', applicantName: 'Chao', applicantEmail: 'chao@example.com', institution: 'Mombasa TVET' },
  { _id: '5', applicantName: 'No Institution', applicantEmail: 'none@example.com', institution: '  ' },
];

test('institution chart counts unique applicants and merges institution spelling whitespace/case', () => {
  assert.deepEqual(getInstitutionStudentCounts(applications), [
    { institution: 'Nairobi TVET', count: 2 },
    { institution: 'Mombasa TVET', count: 1 },
  ]);
});

test('institution filter matches normalized names and keeps all applications from that institution', () => {
  assert.deepEqual(
    filterApplicationsByInstitution(applications, 'nairobi tvet').map(({ _id }) => _id),
    ['1', '2', '3'],
  );
  assert.equal(filterApplicationsByInstitution(applications, '').length, applications.length);
});
