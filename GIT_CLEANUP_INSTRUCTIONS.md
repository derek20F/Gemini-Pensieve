# Git History Cleanup - Final Instructions

## ✅ What Has Been Done

This PR has successfully:
1. **Removed `.env` from the current branch** by untracking it from git
2. **Removed `supabase/.temp/pooler-url` from the current branch**
3. **Updated `.gitignore`** to prevent future leaks
4. **Created `.env.example`** as a template for developers
5. **Created `SECURITY_NOTICE.md`** with detailed security recommendations

## ⚠️ IMPORTANT: What You Need to Do Next

### Step 1: Verify the Changes
After merging, verify:
```bash
# Check .env is not tracked
git ls-files | grep .env
# Should only show .env.example

# Verify .env is in .gitignore
cat .gitignore | grep .env
# Should show .env entries
```

### Step 2: Rotate Your Credentials IMMEDIATELY
The following credentials were exposed and MUST be rotated:
- Supabase Project ID: `tvgfcjvnnmtxccywmepa`
- Supabase Publishable Key: `sb_publishable_dGnQFtCRiknpTbp_t-kFAQ_k8dRquIf`

**How to rotate:**
1. Log into https://supabase.com/dashboard
2. Go to your project settings > API
3. Generate new anon/public key
4. Update your local `.env` file (copy from `.env.example`)
5. Update any deployment environments

### Step 3: Clean Git History (Optional but Recommended)
The `.env` file still exists in old commits. To completely remove it from history:

```bash
# Backup your repository first!
git clone --mirror https://github.com/derek20F/GeminiHackathon-Pensieve.git backup

# Then run BFG Repo-Cleaner (easier than filter-branch)
# Download from: https://rtyley.github.io/bfg-repo-cleaner/
java -jar bfg.jar --delete-files .env
java -jar bfg.jar --delete-files pooler-url

# Or use git filter-repo (recommended)
git filter-repo --invert-paths --path .env --path supabase/.temp/pooler-url --force

# Clean up
git reflog expire --expire=now --all
git gc --prune=now --aggressive

# Force push to all branches
git push --force --all
```

**⚠️ WARNING:** This rewrites history. All collaborators must re-clone the repository.

### Step 4: Enable GitHub Secret Scanning
1. Go to repository Settings > Security > Code security and analysis
2. Enable "Secret scanning"
3. Enable "Push protection" to prevent future leaks

### Step 5: Future Prevention
- Never commit `.env` files again
- Always use `.env.example` for templates
- Consider using tools like `git-secrets` or `gitleaks` locally
- Use GitHub Secrets for CI/CD instead of committing credentials

## Questions?

See `SECURITY_NOTICE.md` for more detailed security recommendations and best practices.
