/**
 * DataService — loads and caches the synthetic client profile dataset.
 * All data access goes through this module.
 */

/** @type {import('../../data/synthetic-dataset.json')[]} */
let cachedProfiles = null;

/**
 * Fetch and cache the synthetic dataset.
 * Subsequent calls return the cached result.
 * @returns {Promise<Object[]>} All ClientProfiles from the dataset
 */
export async function loadDataset() {
  if (cachedProfiles) {
    return cachedProfiles;
  }

  let response;
  try {
    response = await fetch('data/synthetic-dataset.json');
  } catch (err) {
    throw new Error(`Failed to fetch dataset: ${err.message}`);
  }

  if (!response.ok) {
    throw new Error(
      `Failed to load dataset: HTTP ${response.status} ${response.statusText}`
    );
  }

  let data;
  try {
    data = await response.json();
  } catch (err) {
    throw new Error(`Failed to parse dataset JSON: ${err.message}`);
  }

  if (!Array.isArray(data)) {
    throw new Error('Dataset is not an array of profiles');
  }

  cachedProfiles = data;
  return cachedProfiles;
}

/**
 * Get a single profile by its id.
 * Returns undefined if not found or dataset not yet loaded.
 * @param {string} id
 * @returns {Object|undefined}
 */
export function getProfileById(id) {
  if (!cachedProfiles) {
    return undefined;
  }
  return cachedProfiles.find((p) => p.id === id);
}

/**
 * Get all loaded profiles.
 * Returns an empty array if the dataset has not been loaded yet.
 * @returns {Object[]}
 */
export function getAllProfiles() {
  return cachedProfiles || [];
}
