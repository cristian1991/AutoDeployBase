// ====================
// AUTH ENDPOINTS
// ====================

app.get('/api/auth/me', async (req, res) => {
  try {
    console.log('🔍 /api/auth/me called:', {
      hasSession: !!req.session,
      sessionID: req.sessionID,
      userId: req.session?.userId,
      email: req.session?.email,
      queryEmail: req.query.email,
      headerEmail: req.headers['x-user-email']
    });

    // Check session first
    if (req.session && req.session.userId) {
      console.log('✅ Valid session found, fetching user:', req.session.userId);
      const user = await prisma.${modelName}.findUnique({
        where: { id: req.session.userId }
      });

      if (user) {
        const transformed = {
          ...user,
          role: user.role?.toLowerCase()
        };
        console.log('✅ User found via session:', user.email);
        return res.json(transformed);
      } else {
        console.log('❌ User not found for session userId:', req.session.userId);
      }
    } else {
      console.log('⚠️  No valid session found');
    }

    // Fallback to email param for backwards compatibility
    const email = req.query.email || req.headers['x-user-email'];

    if (!email) {
      console.log('❌ No email in query/header, returning 401');
      return res.status(401).json({ error: 'Not authenticated' });
    }

    console.log('⚠️  Falling back to email lookup:', email);
    const user = await prisma.${modelName}.findUnique({
      where: { email }
    });

    if (!user) {
      console.log('❌ User not found for email:', email);
      return res.status(404).json({ error: 'User not found' });
    }

    // Transform role to lowercase for frontend
    const transformed = {
      ...user,
      role: user.role?.toLowerCase()
    };

    res.json(transformed);
  } catch (error) {
    console.error('❌ Error in /api/auth/me:', error);
    res.status(500).json({ error: error.message });
  }
});

// ====================
// SETUP ENDPOINTS (First-time deployment)
// ====================

app.get('/api/auth/setup-needed', async (req, res) => {
  try {
    // Find admin user - check both ADMIN constant and any user with role field
    let adminUser = null;

    try {
      // Try Prisma enum constant first
      adminUser = await prisma.${modelName}.findFirst({
        where: { role: 'ADMIN' }
      });
    } catch (e) {
      // If that fails, get first user (might not have role enum)
      console.log('Enum lookup failed, trying raw query');
    }

    // If no admin found, try getting any user (for debugging)
    if (!adminUser) {
      adminUser = await prisma.${modelName}.findFirst({
        orderBy: { created_date: 'asc' }
      });
      console.log('No ADMIN user found, using first user:', adminUser?.email);
    }

    if (!adminUser) {
      // No users found - setup IS needed to create first admin
      return res.json({
        setupNeeded: true,
        message: 'No users found - first admin account needs to be created',
        adminEmail: null,
        adminName: null
      });
    }

    // Check if admin has password set
    const needsSetup = !adminUser.password;

    res.json({
      setupNeeded: needsSetup,
      adminEmail: adminUser.email,
      adminName: adminUser.full_name
    });
  } catch (error) {
    console.error('Error checking setup status:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/auth/setup', async (req, res) => {
  try {
    const { email, password, name, first_name, last_name, full_name } = req.body;
    const resolvedFirstName = first_name || full_name?.split(' ')[0] || name?.split(' ')[0] || '';
    const resolvedLastName = last_name || full_name?.split(' ').slice(1).join(' ') || name?.split(' ').slice(1).join(' ') || '';
    const resolvedFullName = full_name || name || (resolvedFirstName + ' ' + resolvedLastName).trim();

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Find the user
    const user = await prisma.${modelName}.findUnique({
      where: { email }
    });

    if (!user) {
      // No user exists - create new admin user
      if (!resolvedFullName || !resolvedFirstName || !resolvedLastName) {
        return res.status(400).json({ error: 'First name and last name are required for new admin' });
      }

      // Generate MongoDB-style ObjectId (24 hex chars)
      const crypto = await import('crypto');
      const id = crypto.randomBytes(12).toString('hex');

      // Build user data object dynamically based on available fields
      const userData = {
        id,
        email,
        password: hashedPassword,
        role: 'ADMIN',
        created_date: new Date(),
        updated_date: new Date()
      };

      // Add optional fields if they exist in schema
      const userFields = Object.keys(prisma.${modelName}.fields);
      if (userFields.includes('full_name')) userData.full_name = resolvedFullName;
      if (userFields.includes('first_name')) userData.first_name = resolvedFirstName;
      if (userFields.includes('last_name')) userData.last_name = resolvedLastName;
      if (userFields.includes('phone')) userData.phone = '';

      await prisma.${modelName}.create({
        data: userData
      });

      return res.json({ success: true, message: 'Admin account created successfully' });
    }

    // User exists - check if password is already set
    if (user.password) {
      return res.status(400).json({ error: 'Password already set. Please use login page.' });
    }

    // Update existing user with password
    await prisma.${modelName}.update({
      where: { email },
      data: { password: hashedPassword }
    });

    res.json({ success: true, message: 'Password set successfully' });
  } catch (error) {
    console.error('Error during setup:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/auth/change-password', async (req, res) => {
  try {
    const { email, currentPassword, newPassword } = req.body;

    if (!email || !currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Email, current password, and new password are required' });
    }

    // Find the user
    const user = await prisma.${modelName}.findUnique({
      where: { email }
    });

    if (!user || !user.password) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Verify current password
    const validPassword = await bcrypt.compare(currentPassword, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update user with new password
    await prisma.${modelName}.update({
      where: { email },
      data: { password: hashedPassword }
    });

    // Return user without password
    const { password: _, ...userWithoutPassword } = user;
    const transformed = {
      ...userWithoutPassword,
      role: userWithoutPassword.role?.toLowerCase()
    };

    res.json({
      success: true,
      message: 'Password changed successfully',
      user: transformed
    });
  } catch (error) {
    console.error('Error changing password:', error);
    res.status(500).json({ error: error.message });
  }
});

