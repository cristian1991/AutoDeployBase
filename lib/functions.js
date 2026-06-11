/**
 * Custom Server Functions
 * Provides: generatePDF, triggerPDFEmail, sendEmailWithAttachment, exportDatabaseBackup, etc.
 */

import { generatePDF as generatePDFUtil } from './pdf-renderer.js';
import { deletePrivateFile as deleteFile } from './integrations.js';
import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

// Generate unique ID
function generateId() {
  return crypto.randomBytes(12).toString('hex');
}

const PRIVATE_DIR = process.env.PRIVATE_DIR || './private-files';

/**
 * Generate PDF from template
 * @param {Object} params - { template_id, registration_id, data }
 */
export async function generatePDF(params, prisma) {
  try {
    const { template_id, registration_id, data, preview, course_id, package_deal_id, stream_only } = params;

    // Fetch template
    const template = await prisma.pdftemplate.findUnique({
      where: { id: template_id }
    });

    if (!template) {
      throw new Error('Template not found');
    }

    // Merge data with registration/user/course data if registration_id provided
    let mergedData = data || {};

    // Preview mode: generate PDF with course/package data but empty user fields
    if (preview && (course_id || package_deal_id)) {
      if (course_id) {
        const course = await prisma.course.findUnique({
          where: { id: course_id }
        });

        const session = await prisma.coursesession.findFirst({
          where: { course_id },
          orderBy: { start_date: 'asc' }
        });

        mergedData = {
          course,
          session,
          user: {
            first_name: '',
            last_name: '',
            full_name: '',
            email: '',
            phone: '',
            birth_date: null,
            professional_role: '',
            clinic_name: '',
            user_type: '',
            company_name: '',
            cf: '',
            piva: '',
            sede_legale: '',
            codice_univoco: '',
            dietary_requirements: ''
          },
          ...data
        };
      } else if (package_deal_id) {
        const packageDeal = await prisma.packagedeal.findUnique({
          where: { id: package_deal_id }
        });

        let packageSessions = null;
        if (packageDeal && packageDeal.session_ids) {
          const sessionIds = packageDeal.session_ids;
          if (Array.isArray(sessionIds) && sessionIds.length > 0) {
            packageSessions = [];
            for (const sessionId of sessionIds) {
              const pkgSession = await prisma.coursesession.findUnique({
                where: { id: sessionId }
              });
              if (pkgSession) {
                const pkgCourse = await prisma.course.findUnique({
                  where: { id: pkgSession.course_id }
                });

                let sessionLocations = [];
                let sessionAddresses = [];

                if (pkgSession.days && Array.isArray(pkgSession.days)) {
                  pkgSession.days.forEach(day => {
                    if (day.location) sessionLocations.push(day.location);
                    if (day.address) sessionAddresses.push(day.address);
                  });
                }

                sessionLocations = [...new Set(sessionLocations)];
                sessionAddresses = [...new Set(sessionAddresses)];

                const finalLocation = sessionLocations.length > 0
                  ? sessionLocations[0]
                  : (pkgSession.location || pkgCourse?.location || null);

                const finalAddress = sessionAddresses.length > 0
                  ? sessionAddresses[0]
                  : (pkgSession.address || pkgCourse?.address || null);

                packageSessions.push({
                  ...pkgSession,
                  courseTitle: pkgCourse?.title || pkgCourse?.name || '',
                  location: finalLocation,
                  address: finalAddress,
                  days: pkgSession.days
                });
              }
            }
          }
        }

        mergedData = {
          package: packageDeal,
          packageSessions,
          user: {
            first_name: '',
            last_name: '',
            full_name: '',
            email: '',
            phone: '',
            birth_date: null,
            professional_role: '',
            clinic_name: '',
            user_type: '',
            company_name: '',
            cf: '',
            piva: '',
            sede_legale: '',
            codice_univoco: '',
            dietary_requirements: ''
          },
          ...data
        };
      }
    } else if (registration_id) {
      const registration = await prisma.registration.findUnique({
        where: { id: registration_id }
      });

      if (registration) {
        // Use snapshot data if it exists (legal compliance - shows exact data from checkout)
        if (registration.snapshot_data) {
          // Snapshot exists - use it directly to ensure PDF shows exactly what user agreed to
          mergedData = {
            ...registration.snapshot_data,
            registration, // Include registration for any additional fields
            ...data
          };
        } else {
          // No snapshot - fetch live data (backwards compatibility for old registrations)
          // Fetch related course and session data
          const course = registration.course_id ? await prisma.course.findUnique({
            where: { id: registration.course_id }
          }) : null;

          const session = registration.session_id ? await prisma.coursesession.findUnique({
            where: { id: registration.session_id }
          }) : null;

          // Fetch package data if this is a package registration
          const packageDeal = registration.package_deal_id ? await prisma.packagedeal.findUnique({
            where: { id: registration.package_deal_id }
          }) : null;

          // Fetch package sessions and their courses if this is a package deal
          let packageSessions = null;
          if (packageDeal && packageDeal.session_ids) {
            const sessionIds = packageDeal.session_ids;
            if (Array.isArray(sessionIds) && sessionIds.length > 0) {
              packageSessions = [];
              for (const sessionId of sessionIds) {
                const pkgSession = await prisma.coursesession.findUnique({
                  where: { id: sessionId }
                });
                if (pkgSession) {
                  const pkgCourse = await prisma.course.findUnique({
                    where: { id: pkgSession.course_id }
                  });

                  // Extract locations and addresses from days if available
                  let sessionLocations = [];
                  let sessionAddresses = [];

                  if (pkgSession.days && Array.isArray(pkgSession.days)) {
                    pkgSession.days.forEach(day => {
                      if (day.location) sessionLocations.push(day.location);
                      if (day.address) sessionAddresses.push(day.address);
                    });
                  }

                  // Get unique values
                  sessionLocations = [...new Set(sessionLocations)];
                  sessionAddresses = [...new Set(sessionAddresses)];

                  // Fallback logic:
                  // 1. Use unique locations/addresses from days
                  // 2. Fallback to session location/address
                  // 3. Fallback to course location/address
                  const finalLocation = sessionLocations.length > 0
                    ? sessionLocations[0]
                    : (pkgSession.location || pkgCourse?.location || null);

                  const finalAddress = sessionAddresses.length > 0
                    ? sessionAddresses[0]
                    : (pkgSession.address || pkgCourse?.address || null);

                  packageSessions.push({
                    ...pkgSession,
                    courseTitle: pkgCourse?.title || pkgCourse?.name || '',
                    location: finalLocation,
                    address: finalAddress,
                    days: pkgSession.days
                  });
                }
              }
            }
          }

          // Fetch user data
          const user = await prisma.users.findUnique({
            where: { email: registration.user_email }
          });

          // Fetch site settings for default deposit amount
          const siteSettings = await prisma.sitesettings.findFirst();

          // Build consistent user object for PDF template
          // Priority: registration data > user data (registration is more specific/current)
          const pdfUser = {
            // Basic info from user table
            first_name: user?.first_name || '',
            last_name: user?.last_name || '',
            full_name: user?.full_name || registration.user_name || '',
            email: user?.email || registration.user_email || '',
            phone: user?.phone || registration.user_phone || '',
            birth_date: user?.birth_date || null,

            // Professional info - registration takes priority
            professional_role: registration.professional_role || user?.professional_role || '',
            clinic_name: registration.clinic_name || user?.clinic_name || '',

            // Company info from user
            user_type: user?.user_type || '',
            company_name: user?.company_name || '',
            cf: user?.cf || '',
            piva: user?.piva || '',
            sede_legale: user?.sede_legale || '',
            codice_univoco: user?.codice_univoco || '',

            // Dietary requirements - check both fields consistently
            dietary_requirements: registration.dietary_requirements || user?.dietary_requirements || ''
          };

          mergedData = {
            registration,
            course,
            session,
            package: packageDeal,
            packageSessions,
            siteSettings,
            user: pdfUser,
            ...data
          };
        }
      }
    }

    // Generate PDF
    const pdfBuffer = await generatePDFUtil(template, mergedData);

    // If stream_only flag is set, return buffer directly without saving to disk
    if (stream_only) {
      return {
        buffer: pdfBuffer,
        template_name: template.name
      };
    }

    // Save PDF to private storage
    const filename = `${template.name.replace(/[^a-z0-9]/gi, '_')}_${Date.now()}.pdf`;
    const filePath = path.join(PRIVATE_DIR, filename);
    fs.writeFileSync(filePath, pdfBuffer);

    const file_uri = `private://${filename}`;

    // In preview mode, skip database record creation
    if (preview) {
      return {
        file_uri,
        filename,
        template_name: template.name
      };
    }

    // Create GeneratedPDF record
    // Note: snapshot_data is stored in Registration table (set at checkout) for legal compliance
    const generatedPDF = await prisma.generatedpdf.create({
      data: {
        id: generateId(),
        registration_id,
        template_id,
        template_name: template.name,
        filename,
        file_url: file_uri,
        event_type: template.trigger_event,
        generation_status: 'completed',
        sent_via_email: false,
        created_date: new Date()
      }
    });

    return {
      pdf_id: generatedPDF.id,
      file_uri,
      filename,
      template_name: template.name
    };
  } catch (error) {
    console.error('Error generating PDF:', error);
    throw error;
  }
}

/**
 * Trigger PDF generation and optionally send via email
 * @param {Object} params - { event, registration_id, template_id, recipient_email }
 */
export async function triggerPDFEmail(params, prisma) {
  try {
    // Support both camelCase and snake_case params for compatibility
    const { event, template_id } = params;
    const registration_id = params.registration_id || params.registrationId;
    const recipient_email = params.recipient_email || params.recipientEmail || params.userEmail;

    // Find template by event or template_id
    let template;
    if (template_id) {
      template = await prisma.pdftemplate.findUnique({
        where: { id: template_id }
      });
    } else if (event) {
      const templates = await prisma.pdftemplate.findMany({
        where: {
          trigger_event: event,
          is_active: true
        }
      });
      template = templates[0];
    }

    if (!template) {
      throw new Error('No active template found for this event');
    }

    // Generate PDF
    const pdfResult = await generatePDF({
      template_id: template.id,
      registration_id
    }, prisma);

    // Send email if auto_send_email is enabled or recipient_email is provided
    if (template.auto_send_email || recipient_email) {
      const registration = await prisma.registration.findUnique({
        where: { id: registration_id }
      });

      const email = recipient_email || registration?.user_email;

      if (email) {
        // Read PDF file
        const pdfPath = path.join(PRIVATE_DIR, pdfResult.filename);
        const pdfBuffer = fs.readFileSync(pdfPath);

        await sendEmailWithAttachment({
          to: email,
          subject: `${template.name} - OdontoNext`,
          html: `
            <h2>${template.name}</h2>
            <p>In allegato trovi il documento richiesto.</p>
            <p>Cordiali saluti,<br>Il team di OdontoNext</p>
          `,
          attachments: [
            {
              filename: pdfResult.filename,
              content: pdfBuffer
            }
          ]
        }, prisma);

        // Update GeneratedPDF record
        await prisma.generatedpdf.update({
          where: { id: pdfResult.pdf_id },
          data: {
            sent_via_email: true,
            recipient_email: email
          }
        });
      }
    }

    return pdfResult;
  } catch (error) {
    console.error('Error triggering PDF email:', error);
    throw error;
  }
}

/**
 * Send email with attachment
 * @param {Object} params - { to, subject, html, text, attachments }
 */
export async function sendEmailWithAttachment(params, _prisma) {
  try {
    const { to, subject, html, text, attachments } = params;

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });

    const mailOptions = {
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      html,
      text,
      attachments
    };

    const info = await transporter.sendMail(mailOptions);

    return {
      success: true,
      messageId: info.messageId
    };
  } catch (error) {
    console.error('Error sending email with attachment:', error);
    throw error;
  }
}

/**
 * Serve generated PDF directly (no storage needed)
 * Uses Registration.snapshot_data as authoritative source for legal compliance
 * @param {Object} params - { pdf_id or documentId }
 * @param {Object} prisma - Prisma client
 * @param {Object} res - Express response object
 */
export async function serveGeneratedPDF(params, prisma, res) {
  try {
    const { pdf_id, documentId } = params;
    const id = pdf_id || documentId;

    if (!id) {
      throw new Error('No document ID provided (pdf_id or documentId required)');
    }

    const pdfRecord = await prisma.generatedpdf.findUnique({
      where: { id },
      include: {
        Registration: true
      }
    });

    if (!pdfRecord) {
      throw new Error('Document not found');
    }

    if (!pdfRecord.template_id) {
      throw new Error('Cannot regenerate PDF: missing template');
    }

    // Use Registration.snapshot_data as authoritative source (set at checkout)
    // Fall back to GeneratedPDF.snapshot_data for backwards compatibility
    let snapshotData = null;

    if (pdfRecord.Registration && pdfRecord.Registration.snapshot_data) {
      snapshotData = pdfRecord.Registration.snapshot_data;
    } else if (pdfRecord.snapshot_data) {
      snapshotData = pdfRecord.snapshot_data;
    }

    if (!snapshotData) {
      throw new Error('Cannot regenerate PDF: missing snapshot data');
    }

    // Fetch template
    const template = await prisma.pdftemplate.findUnique({
      where: { id: pdfRecord.template_id }
    });

    if (!template) {
      throw new Error('Template not found');
    }

    // Generate PDF from snapshot data (ensures consistency with original)
    const pdfBuffer = await generatePDFUtil(template, snapshotData);

    // Set headers for PDF inline display
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Length', pdfBuffer.length);

    // Stream PDF directly to browser
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Error serving PDF:', error);
    throw error;
  }
}

/**
 * Get download URL for uploaded files (NOT for generated PDFs - use /api/pdf/serve/:id instead)
 * This function is legacy and only used for actual uploaded documents
 * @param {Object} params - { pdf_id }
 */
export async function getDocumentDownloadUrl(params, prisma) {
  try {
    const { pdf_id, documentId } = params;
    const id = pdf_id || documentId;

    if (!id) {
      throw new Error('No document ID provided (pdf_id or documentId required)');
    }

    const pdf = await prisma.generatedpdf.findUnique({
      where: { id }
    });

    if (!pdf) {
      throw new Error('Document not found');
    }

    // Check if file exists
    const filename = pdf.file_url.replace('private://', '');
    const filePath = path.join(PRIVATE_DIR, filename);

    if (!fs.existsSync(filePath)) {
      throw new Error('File not found. For generated PDFs, use /api/pdf/serve/:id endpoint.');
    }

    // Generate signed URL for uploaded file
    const { createSignedUrl } = await import('./integrations.js');
    const signedData = createSignedUrl(pdf.file_url);

    return {
      data: {
        signed_url: signedData.signed_url,
        download_url: signedData.signed_url,
        filename: pdf.filename
      }
    };
  } catch (error) {
    console.error('Error getting download URL:', error);
    throw error;
  }
}

/**
 * Generate preview PDF with custom template data
 * Used by PDF template editor for previewing templates
 * @param {Object} params - { registrationId, courseId, packageId, templateData }
 * @param {Object} prisma - Prisma client
 * @param {Object} res - Express response object
 */
export async function generatePreviewPDF(params, prisma, res) {
  try {
    const { registrationId, courseId, packageId, templateData } = params;

    if (!templateData) {
      throw new Error('Template data is required for preview');
    }

    // Create a temporary in-memory template
    const template = {
      id: 'preview',
      name: 'Preview',
      template_data: templateData,
      trigger_event: 'registration_created'
    };

    // Fetch data based on what's provided
    let mergedData = {};

    if (registrationId) {
      // Fetch registration data
      const registration = await prisma.registration.findUnique({
        where: { id: registrationId }
      });

      if (registration && registration.snapshot_data) {
        mergedData = registration.snapshot_data;
      }
    } else if (courseId) {
      // Fetch course data with empty user fields
      const course = await prisma.course.findUnique({
        where: { id: courseId }
      });

      const session = await prisma.coursesession.findFirst({
        where: { course_id: courseId },
        orderBy: { start_date: 'asc' }
      });

      mergedData = {
        course,
        session,
        user: {
          first_name: '',
          last_name: '',
          email: '',
          phone: '',
          user_type: '',
          company_name: '',
          cf: '',
          piva: '',
          sede_legale: '',
          codice_univoco: '',
          professional_role: '',
          clinic_name: '',
          dietary_requirements: ''
        }
      };
    } else if (packageId) {
      // Fetch package data with empty user fields
      const packageDeal = await prisma.packagedeal.findUnique({
        where: { id: packageId }
      });

      let packageSessions = [];
      let courses = [];
      const courseMap = new Map();

      if (packageDeal && packageDeal.session_ids) {
        for (const sessionId of packageDeal.session_ids) {
          const session = await prisma.coursesession.findUnique({
            where: { id: sessionId }
          });
          if (session) {
            const course = await prisma.course.findUnique({
              where: { id: session.course_id }
            });

            packageSessions.push({
              ...session,
              courseTitle: course?.title || '',
              location: session.location || course?.location || '',
              address: session.address || course?.address || ''
            });

            // Collect unique courses
            if (course && !courseMap.has(course.id)) {
              courseMap.set(course.id, {
                id: course.id,
                title: course.title,
                description: course.description,
                short_description: course.short_description,
                duration_days: course.duration_days
              });
            }
          }
        }
      }

      courses = Array.from(courseMap.values());

      // Sort sessions by start_date ascending
      packageSessions.sort((a, b) => {
        const dateA = new Date(a.start_date);
        const dateB = new Date(b.start_date);
        return dateA - dateB;
      });

      mergedData = {
        package: packageDeal,
        packageSessions,
        sessions: packageSessions, // Also add as sessions array for snapshot compatibility
        courses,
        user: {
          first_name: '',
          last_name: '',
          email: '',
          phone: '',
          user_type: '',
          company_name: '',
          cf: '',
          piva: '',
          sede_legale: '',
          codice_univoco: '',
          professional_role: '',
          clinic_name: '',
          dietary_requirements: ''
        }
      };
    }

    // Generate PDF directly using the utility
    const pdfBuffer = await generatePDFUtil(template, mergedData);

    // Set headers for PDF inline display
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Length', pdfBuffer.length);

    // Stream PDF directly to browser
    res.send(pdfBuffer);
  } catch (error) {
    console.error('Error generating preview PDF:', error);
    throw error;
  }
}

/**
 * Delete a private file
 * @param {Object} params - { file_uri }
 */
export async function deletePrivateFile(params, _prisma) {
  try {
    const { file_uri } = params;

    const success = deleteFile(file_uri);

    return { success };
  } catch (error) {
    console.error('Error deleting file:', error);
    throw error;
  }
}

/**
 * Export database backup
 */
export async function exportDatabaseBackup(params, prisma) {
  try {
    // Get all table names from Prisma models
    const tables = Object.keys(prisma).filter(key =>
      !key.startsWith('_') &&
      !key.startsWith('$') &&
      typeof prisma[key] === 'object'
    );

    const backup = {};

    // Export all tables
    for (const table of tables) {
      try {
        backup[table] = await prisma[table].findMany();
      } catch (error) {
        console.log(`Skipping table ${table}:`, error.message);
      }
    }

    // Save to file
    const filename = `database_backup_${Date.now()}.json`;
    const filePath = path.join(PRIVATE_DIR, filename);
    fs.writeFileSync(filePath, JSON.stringify(backup, null, 2));

    const file_uri = `private://${filename}`;

    return {
      file_uri,
      filename,
      record_count: Object.values(backup).reduce((sum, arr) => sum + (arr?.length || 0), 0)
    };
  } catch (error) {
    console.error('Error exporting database:', error);
    throw error;
  }
}
