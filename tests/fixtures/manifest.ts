// The authentic public certificates used as test documents, and what a
// person reading each one finds printed on it. Every value here was checked
// against the document itself: the Thermo Fisher ones through their embedded
// text, the Duchefa scans by eye.
//
// Test data only: nothing under src/ may import this file, and none of these
// values may reach an extraction prompt or the policy.
export type CertificateFixture = {
  id: string;
  // Path below tests/fixtures.
  file: string;
  sourceUrl: string;
  supplier: string;
  productCode: string;
  lot: string;
  pageCount: number;
  // Size and checksum of the copy that was evaluated.
  bytes: number;
  sha256: string;
  // True when the source renders a new file for every request, so a later
  // download has the same content but another size and checksum.
  renderedPerRequest: boolean;
  // False when the file is fetched locally and not kept in the repository.
  committed: boolean;
  // A date the page labels as expiration or expiry, as printed; null when
  // the page prints none. A retest date is not one.
  expirationDate: string | null;
  retestDate: string | null;
  // The distinctive part of a quality-system certificate number printed on
  // the page. It identifies neither the product nor the lot.
  certificateNumber: string | null;
};

const THERMO = "Thermo Fisher Scientific";
const ECERT = "https://assets.thermofisher.com/api/ecertificate";
const GEEL =
  "https://assets.thermofisher.com/TFS-Assets/CCG/certificate/Certificate-of-Analysis";

export const CERTIFICATE_FIXTURES: readonly CertificateFixture[] = [
  {
    id: "duchefa-c1006-018381",
    file: "duchefa-c1006-6562.pdf",
    sourceUrl: "https://duchefa-biochemie.com/ac/download/number/c1006/id/6562",
    supplier: "Duchefa Biochemie",
    productCode: "C1006",
    lot: "018381",
    pageCount: 1,
    bytes: 204776,
    sha256: "163a9db7cd3bb4ad0142db0d1a4682b69f26be69ad015e6351009a98b9cf74b9",
    committed: true,
    renderedPerRequest: false,
    expirationDate: "28-02-2027",
    retestDate: null,
    certificateNumber: null,
  },
  {
    id: "duchefa-c1006-019176",
    file: "duchefa-c1006-6923.pdf",
    sourceUrl: "https://duchefa-biochemie.com/ac/download/number/c1006/id/6923",
    supplier: "Duchefa Biochemie",
    productCode: "C1006",
    lot: "019176",
    pageCount: 1,
    bytes: 205188,
    sha256: "d45abde62e30326d3798492e91ec1bd887efc625377eb2781e346cb20dc40412",
    committed: true,
    renderedPerRequest: false,
    expirationDate: "31-03-2028",
    retestDate: null,
    certificateNumber: null,
  },
  {
    id: "thermo-a955-2600027",
    file: "thermo-fisher/a955-2600027.pdf",
    sourceUrl: `${ECERT}/cb8612d8-82a8-457b-80cb-7fd4e7dd1694`,
    supplier: THERMO,
    productCode: "A955",
    lot: "2600027",
    pageCount: 2,
    bytes: 127654,
    sha256: "25882a0ce8cbd8025ae6cfc6ed42aeab491275203b34b8056526ae1b56facfb7",
    committed: false,
    renderedPerRequest: true,
    // Prints "Expiry Phrase: Use within 3 years of opening", which is no date.
    expirationDate: null,
    retestDate: null,
    certificateNumber: "QMS42099",
  },
  {
    id: "thermo-a955-265275",
    file: "thermo-fisher/a955-265275.pdf",
    sourceUrl: `${ECERT}/420c915a-dee5-4aaf-9a29-e62a9b431a0b`,
    supplier: THERMO,
    productCode: "A955",
    lot: "265275",
    pageCount: 2,
    bytes: 129245,
    sha256: "de4d39ffb6825dacac9a67bfe83b773232d6735b3d93f256081b44932e8ba424",
    committed: false,
    renderedPerRequest: true,
    expirationDate: null,
    retestDate: "09/Oct/2031",
    certificateNumber: "0120633",
  },
  {
    id: "thermo-a955-262400",
    file: "thermo-fisher/a955-262400.pdf",
    sourceUrl: `${ECERT}/1e972b88-cd8b-44e0-beda-1a7db54eec56`,
    supplier: THERMO,
    productCode: "A955",
    lot: "262400",
    pageCount: 2,
    bytes: 126150,
    sha256: "0c869ea54e0c77f4bc5e04fdf83e84934d28525b3e61dbc8cc390983608dabf9",
    committed: false,
    renderedPerRequest: true,
    expirationDate: null,
    retestDate: "04/May/2031",
    certificateNumber: "0120633",
  },
  {
    id: "thermo-a509-1126055",
    file: "thermo-fisher/a509-1126055.pdf",
    sourceUrl:
      "https://assets.thermofisher.com/TFS-Assets/certificate/C/COA/COA_11395790_08062026162246_1126055_1.pdf",
    supplier: THERMO,
    productCode: "A509",
    lot: "1126055",
    pageCount: 2,
    bytes: 51010,
    sha256: "7eb4903234db78a88859c2eef3eec5c8b6bb788508c4c6db563b1c1a2f9c1cf6",
    committed: false,
    renderedPerRequest: false,
    expirationDate: "07/13/2028",
    retestDate: null,
    certificateNumber: "0120633",
  },
  {
    id: "thermo-40118-a0408127",
    file: "thermo-fisher/40118-a0408127.pdf",
    sourceUrl: `${GEEL}/GEEL_40118_A0408127.pdf`,
    supplier: THERMO,
    productCode: "40118",
    lot: "A0408127",
    pageCount: 1,
    bytes: 175721,
    sha256: "73d42f39dbb7f9e306af75a87cd0d556bb97a8ea9ebc3c78187cd4e338137efd",
    committed: false,
    renderedPerRequest: false,
    expirationDate: null,
    retestDate: null,
    certificateNumber: null,
  },
  {
    id: "thermo-25538-a0348299",
    file: "thermo-fisher/25538-a0348299.pdf",
    sourceUrl: `${GEEL}/GEEL_25538_A0348299.PDF`,
    supplier: THERMO,
    productCode: "25538",
    lot: "A0348299",
    pageCount: 1,
    bytes: 42728,
    sha256: "7fd7344599c33df2e50686e1714ab418974c7107df98f1090f95488381404674",
    committed: false,
    renderedPerRequest: false,
    expirationDate: null,
    retestDate: "07/27/2029",
    certificateNumber: null,
  },
  {
    id: "thermo-45618-a0465848",
    file: "thermo-fisher/45618-a0465848.pdf",
    sourceUrl: `${GEEL}/GEEL_45618_A0465848.PDF`,
    supplier: THERMO,
    productCode: "45618",
    lot: "A0465848",
    pageCount: 1,
    bytes: 42687,
    sha256: "e7a07991db45a9590122bdf9b3f358a8d00b3b5a016edc2720dcdce117b8f8e7",
    committed: false,
    renderedPerRequest: false,
    expirationDate: null,
    retestDate: "09/03/2029",
    certificateNumber: null,
  },
  {
    id: "thermo-44780-a0462505",
    file: "thermo-fisher/44780-a0462505.pdf",
    sourceUrl: `${GEEL}/GEEL_44780_A0462505.PDF`,
    supplier: THERMO,
    productCode: "44780",
    lot: "A0462505",
    pageCount: 1,
    bytes: 43583,
    sha256: "cad5f5303f878d6104aee2d86dd4c908cacf6dcae3db0db6e3ef11eaa2b4e518",
    committed: false,
    renderedPerRequest: false,
    expirationDate: null,
    retestDate: "05/03/2027",
    certificateNumber: null,
  },
];
