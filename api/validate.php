<?php
// validate.php - server-side checks, same rules as validation.js
function validateVisitor(array $d): ?string {
    $name  = trim($d['full_name'] ?? '');
    $phone = preg_replace('/[\s-]/', '', $d['contact_number'] ?? '');
    $idNo  = trim($d['id_number'] ?? '');
    $plate = strtoupper(trim($d['vehicle_plate'] ?? ''));

    if (!preg_match("/^[A-Za-z .,'-]{2,100}$/", $name))  return "Full name must be letters only, 2-100 characters.";
    if (!preg_match('/^(09\d{9}|\+639\d{9})$/', $phone))  return "Contact number must be 09XXXXXXXXX or +639XXXXXXXXX.";
    if (!preg_match('/^[A-Za-z0-9-]{4,30}$/', $idNo))     return "ID number must be 4-30 letters, digits or dashes.";
    if ($plate !== '' && !preg_match('/^[A-Z0-9 -]{5,10}$/', $plate)) return "Vehicle plate must be 5-10 characters.";
    if (strlen(trim($d['purpose'] ?? '')) < 3)            return "Purpose must be at least 3 characters.";
    return null;
}