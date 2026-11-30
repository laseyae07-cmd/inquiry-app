import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';

// Maximum number of characters allowed for each field
const LIMITS = {
  customer_name: 100,
  contact: 200,
  subject: 150,
  description: 2000
};

// Names displayed to the user when showing validation errors
const LABELS = {
  customer_name: 'Customer name',
  contact: 'Contact (phone or email)',
  subject: 'Subject',
  description: 'Description',
};

// Check whether all the form fields contain valid data
function validate(values) {
  const errors = {};

  // Go through each field and check its value
  for (const field of Object.keys(LABELS)) {
    const v = values[field].trim();

    // Check whether the field is empty
    if (!v) {
      errors[field] = `${LABELS[field]} is required`;
    }

    // Check whether the field exceeds its character limit
    else if (v.length > LIMITS[field]) {
      errors[field] = `Keep this under ${LIMITS[field]} characters`;
    }
  }

  // Return all the validation errors
  return errors;
}

export default function CreateInquiryPage() {

  // Used to navigate to another page
  const navigate = useNavigate();

  // Store all the values entered into the form
  const [values, setValues] = useState({
    customer_name: '',
    contact: '',
    subject: '',
    description: ''
  });

  // Store validation errors for individual fields
  const [errors, setErrors] = useState({});

  // Track which fields the user has already visited
  const [touched, setTouched] = useState({});

  // Store general error messages for the whole form
  const [formError, setFormError] = useState('');

  // Store the ID of an existing inquiry if a duplicate is found
  const [duplicateId, setDuplicateId] = useState(null);

  // Track whether the form is currently being submitted
  const [submitting, setSubmitting] = useState(false);

  // Handle changes when the user types into a field
  function handleChange(e) {
    const { name, value } = e.target;

    // Create a new object with the updated field value
    const next = { ...values, [name]: value };

    // Update the form values
    setValues(next);

    // If the user has already visited this field, update its validation errors
    if (touched[name]) setErrors(validate(next));
  }

  // Runs when the user clicks or moves away from a form field
  function handleBlur(e) {
    const { name } = e.target;

    // Mark this field as visited
    setTouched(t => ({ ...t, [name]: true }));

    // Check the form fields and update any validation errors
    setErrors(validate(values));
  }

  // Handle the form submission
  async function handleSubmit(e) {

    // Prevent the browser from refreshing the page
    e.preventDefault();

    // Clear previous form errors and duplicate information
    setFormError('');
    setDuplicateId(null);

    // Check whether the entered values are valid
    const found = validate(values);

    // Update the displayed validation errors
    setErrors(found);

    // Mark all fields as visited so their errors can be displayed
    setTouched({
      customer_name: true,
      contact: true,
      subject: true,
      description: true
    });

    // Stop submission if any field contains an error
    if (Object.keys(found).length > 0) return;

    // Show that the form is being submitted
    setSubmitting(true);

    try {
      // Send the inquiry details to the backend
      const data = await api.createInquiry(values);

      // If successful, open the newly created inquiry's detail page
      navigate(`/inquiries/${data.inquiry.id}`);

    } catch (err) {

      // Handle validation errors returned by the backend
      if (err.status === 400 && err.fields.length > 0) {

        // Create an object to store the errors returned by the server
        const serverErrors = {};

        // Match each error with its corresponding form field
        err.fields.forEach(f => {
          serverErrors[f.field] = f.message;
        });

        // Display the server validation errors under the relevant fields
        setErrors(serverErrors);

      }

      // Handle duplicate inquiry submissions
      else if (err.status === 409 && err.body?.existing_id) {
        setFormError(err.message);

        // Store the ID of the existing inquiry
        setDuplicateId(err.body.existing_id);
      }

      // Handle other errors, such as network problems or server errors
      else {
        setFormError(err.message);
      }

      // Stop showing the submitting state
      setSubmitting(false);
    }
  }

  // Reusable function to create a form field with its label and error message
  function field(name, label, Tag = 'input', extra = {}) {

    // Check whether this field has been visited and contains an error
    const showError = touched[name] && errors[name];

    return (
      <>
        {/* Display the field label */}
        <label htmlFor={name}>{label}</label>

        {/* Display the input field or textarea */}
        <Tag
          id={name}
          name={name}
          value={values[name]}
          onChange={handleChange}
          onBlur={handleBlur}
          className={showError ? 'invalid' : ''}
          aria-invalid={showError ? 'true' : 'false'}
          aria-describedby={showError ? `${name}-error` : undefined}
          {...extra}
        />

        {/* Show the validation error below the field */}
        {showError && (
          <p className="field-error" id={`${name}-error`}>
            {errors[name]}
          </p>
        )}
      </>
    );
  }

  return (
    // Form used to create a new customer inquiry
    <form className="card" onSubmit={handleSubmit} noValidate>

      <h1>New inquiry</h1>
      <p className="muted">
        Record what the customer asked so nothing gets lost.
      </p>

      {/* Display the customer information fields */}
      {field('customer_name', 'Customer name')}
      {field('contact', 'Contact (phone or email)')}
      {field('subject', 'Subject')}
      {field('description', 'Description', 'textarea', { rows: 5 })}

      {/* Display a general error message if something goes wrong */}
      {formError && (
        <p className="error" role="alert">
          {formError}{' '}

          {/* Provide a link to the existing inquiry if a duplicate was found */}
          {duplicateId && (
            <Link to={`/inquiries/${duplicateId}`}>
              View the existing inquiry
            </Link>
          )}
        </p>
      )}

      {/* Form action buttons */}
      <div className="actions">

        {/* Submit the form and disable the button while saving */}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : 'Save inquiry'}
        </button>

        {/* Return to the inquiry list without submitting */}
        <Link to="/">
          <button type="button" className="secondary">
            Cancel
          </button>
        </Link>

      </div>
    </form>
  );
}