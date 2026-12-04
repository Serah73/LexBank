#!/usr/bin/env bash
# Generates a synthetic bank statement in the format of a Spanish bank, so the app can be tried and
# demonstrated without personal data. Nothing is read from disk: the layouts are the ones the readers
# expect (see the readers under src/backend/LexBank.Infrastructure) and the movements are invented.
# It needs only bash and the tools that come with Git Bash (GNU date, gzip, od, tail, head).
#
# Usage: ./generate-statement.sh --bank <ruralvia|revolut> [--seed <number>] [file name]
#        ./generate-statement.sh --help
#
# The file is written in the data folder next to this script, which is created if it does not exist.
# Nothing already there is ever overwritten or deleted: a taken name gets _1, _2, _3... appended.
# The seed used is always printed, so a statement can be generated again (or reported) with it.
#
# The statement covers 80 days (more than two months) and always has at least 80 movements: every day
# brings at least one, and an expense the balance cannot cover becomes an income instead of being skipped.
# With the same seed the amounts and descriptions repeat; the dates always end today.

set -euo pipefail

readonly DATA_DIRECTORY="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/data"

readonly STARTING_BALANCE_CENTS=250000
readonly FAKE_HOLDER="Usuario de prueba"
readonly FAKE_IBAN="ES00 0000 0000 0000 0000 0000"
readonly RURALVIA_DAYS=80
readonly REVOLUT_DAYS=80
readonly EXCEL_EPOCH_OFFSET_DAYS=25569

# Each template is: description|minimum cents|maximum cents|sign (+ income, - expense).
# A template repeated more than once is picked more often. The last ones match no predefined rule on
# purpose, so a statement always has uncategorized movements and the accuracy is never a perfect 100%.
readonly -a RURALVIA_TEMPLATES=(
  "tj-mercadona|1200|8500|-" "tj-mercadona|1200|8500|-" "tj-alcampo|800|9000|-" "tj-hiperdino|500|6000|-"
  "tj-zara|1500|7000|-" "tj-titsa|150|900|-" "tj-titsa|150|900|-" "tj-farmacia|300|3500|-"
  "tj-gasolinera|2000|6000|-" "tj-cajero|1000|10000|-" "tj-restaurante|1500|6000|-" "tj-mcdonalds|500|1800|-"
  "cargo bizum a favor de laura gomez|500|4000|-" "trf.ana perez ruiz|3000|15000|-"
  "abono bizum de pedro diaz|500|3000|+" "trf.carlos ruiz|2000|20000|+"
  "tj-peluqueria|1500|4000|-" "tj-libreria|500|3000|-" "tj-gimnasio|2000|5000|-" "tj-estanco|300|2500|-"
)
# What a day brings when the balance cannot cover the expense that was drawn.
readonly RURALVIA_FALLBACK_INCOME="trf.carlos ruiz|2000|20000|+"
readonly RURALVIA_SALARY_DESCRIPTION="nomina empresa ficticia sl"
readonly RURALVIA_SALARY_DAY_OF_MONTH="28"

# Each merchant is: description|minimum cents|maximum cents.
readonly -a REVOLUT_MERCHANTS=(
  "Mercadona|1200|8500" "Mercadona|1200|8500" "Alcampo|800|9000" "Hiperdino|500|6000" "Zara|1500|7000"
  "Burger King|600|2000" "Farmacia Sol|300|3500" "Gasolinera Costa|2000|6000" "Titsa|150|900"
  "Peluqueria Aurora|1500|4000" "Libreria Central|500|3000" "Gimnasio Fit|2000|5000"
)
readonly REVOLUT_SENDER="MARIA PEREZ LOPEZ"

random_value=0
pick_random() {
  random_value=$(( (RANDOM * 32768 + RANDOM) % ($2 - $1 + 1) + $1 ))
}

format_cents() {
  local cents=$1 sign=""
  if (( cents < 0 )); then
    sign="-"
    cents=$(( -cents ))
  fi
  printf '%s%d.%02d' "$sign" $(( cents / 100 )) $(( cents % 100 ))
}

# One or two a day: no day is empty, so the number of movements never drops below the number of days.
transactions_for_today() {
  pick_random 1 2
  transactions_today=$random_value
}

show_help() {
  cat <<HELP
Generates a synthetic bank statement (invented data, no personal information) to try LexBank.

Usage: $0 --bank <ruralvia|revolut> [--seed <number>] [file name]

Options:
  -b, --bank <name>     bank whose format is written (required):
                          ruralvia   XLSX statement, default file name ruralvia.xlsx
                          revolut    CSV statement,  default file name revolut.csv
  -s, --seed <number>   makes the amounts and descriptions repeatable; random if omitted
  -h, --help            shows this help

The statement covers 80 days ending today and has at least 80 movements. The file is created in
the data folder next to this script (created if missing). Nothing there is overwritten or deleted:
if the name is already taken, _1, _2, _3... is appended. The seed used is always printed.
HELP
}

# A one-line bar that only grows (a '#' per step, nothing is ever erased or redrawn, so it looks the same
# in any console). Shown only on a terminal, so that a long run does not look stuck.
readonly PROGRESS_WIDTH=20
progress_filled=-1

show_progress() {
  [[ -t 2 ]] || return 0
  if (( progress_filled < 0 )); then
    printf 'Generating [' >&2
    progress_filled=0
  fi
  while (( progress_filled < $1 * PROGRESS_WIDTH / 100 )); do
    printf '#' >&2
    progress_filled=$(( progress_filled + 1 ))
  done
}

finish_progress() {
  [[ -t 2 ]] || return 0
  show_progress 100
  printf ']
' >&2
}

fail() {
  echo "Error: $*" >&2
  echo "Try: $0 --help" >&2
  exit 1
}

resolve_output_path() {
  local base_name="${custom_name:-$bank}"
  base_name="${base_name%."$extension"}"
  local candidate="$DATA_DIRECTORY/$base_name.$extension"
  local suffix=0
  while [[ -e "$candidate" ]]; do
    suffix=$(( suffix + 1 ))
    candidate="$DATA_DIRECTORY/${base_name}_${suffix}.$extension"
  done
  output_path="$candidate"
}

# ---------------------------------------------------------------------------------------------------
# Revolut (CSV)
# ---------------------------------------------------------------------------------------------------

write_revolut_row() {
  local type=$1 product=$2 day=$3 hour=$4 minute=$5 second=$6 description=$7 amount_cents=$8 balance_cents=$9
  local start end_second=$(( second + 1 ))
  printf -v start '%s %02d:%02d:%02d' "$day" "$hour" "$minute" "$second"
  printf -v end '%s %02d:%02d:%02d' "$day" "$hour" "$minute" "$end_second"
  printf '%s,%s,%s,%s,%s,%s,0.00,EUR,COMPLETADO,%s\n' "$type" "$product" "$start" "$end" "$description" \
    "$(format_cents "$amount_cents")" "$(format_cents "$balance_cents")"
}

generate_revolut() {
  local end_day current_balance_cents=0 deposit_balance_cents=0
  local day_offset day hour minute second transactions_today transaction_index kind
  local merchant description minimum_cents maximum_cents amount_cents
  end_day=$(date -u +%F)

  echo "Tipo,Producto,Fecha de inicio,Fecha de finalización,Descripción,Importe,Comisión,Divisa,State,Saldo"

  for (( day_offset = REVOLUT_DAYS; day_offset >= 0; day_offset-- )); do
    day=$(date -u -d "$end_day -$day_offset days" +%F)
    if (( day_offset == REVOLUT_DAYS )); then
      transactions_today=1
    else
      transactions_for_today
    fi

    for (( transaction_index = 0; transaction_index < transactions_today; transaction_index++ )); do
      pick_random $(( 8 + transaction_index * 5 )) $(( 12 + transaction_index * 5 )); hour=$random_value
      pick_random 0 59; minute=$random_value
      pick_random 0 58; second=$random_value

      # The first movement is always the transfer that funds the account.
      if (( day_offset == REVOLUT_DAYS )); then
        kind=7
      else
        pick_random 0 9; kind=$random_value
      fi

      # A movement the balance cannot cover becomes a transfer in, so no movement is lost.
      if (( kind <= 6 )); then
        IFS='|' read -r merchant minimum_cents maximum_cents <<< "${REVOLUT_MERCHANTS[RANDOM % ${#REVOLUT_MERCHANTS[@]}]}"
        pick_random "$minimum_cents" "$maximum_cents"; amount_cents=$(( -random_value ))
        if (( current_balance_cents + amount_cents < 0 )); then kind=7; fi
      elif (( kind == 8 )); then
        pick_random 5000 15000; amount_cents=$random_value
        if (( current_balance_cents < amount_cents )); then kind=7; fi
      elif (( kind == 9 )); then
        pick_random 2000 8000; amount_cents=$random_value
        if (( deposit_balance_cents < amount_cents )); then kind=7; fi
      fi

      if (( kind <= 6 )); then
        current_balance_cents=$(( current_balance_cents + amount_cents ))
        write_revolut_row "Pago con tarjeta" "Actual" "$day" "$hour" "$minute" "$second" "$merchant" "$amount_cents" "$current_balance_cents"
      elif (( kind == 7 )); then
        if (( day_offset == REVOLUT_DAYS )); then pick_random 80000 150000; else pick_random 3000 20000; fi
        amount_cents=$random_value
        current_balance_cents=$(( current_balance_cents + amount_cents ))
        write_revolut_row "Transferir" "Actual" "$day" "$hour" "$minute" "$second" "Transferencia de $REVOLUT_SENDER" "$amount_cents" "$current_balance_cents"
      elif (( kind == 8 )); then
        current_balance_cents=$(( current_balance_cents - amount_cents ))
        deposit_balance_cents=$(( deposit_balance_cents + amount_cents ))
        write_revolut_row "Transferir" "Actual" "$day" "$hour" "$minute" "$second" "A EUR Cuenta Remunerada" "$(( -amount_cents ))" "$current_balance_cents"
        write_revolut_row "Transferir" "Depósito" "$day" "$hour" "$minute" "$second" "De EUR Actual" "$amount_cents" "$deposit_balance_cents"
      else
        current_balance_cents=$(( current_balance_cents + amount_cents ))
        deposit_balance_cents=$(( deposit_balance_cents - amount_cents ))
        write_revolut_row "Transferir" "Actual" "$day" "$hour" "$minute" "$second" "De EUR Cuenta Remunerada" "$amount_cents" "$current_balance_cents"
        write_revolut_row "Transferir" "Depósito" "$day" "$hour" "$minute" "$second" "A EUR Actual" "$(( -amount_cents ))" "$deposit_balance_cents"
      fi
    done

    if (( deposit_balance_cents > 0 )); then
      pick_random 0 1; amount_cents=$random_value
      deposit_balance_cents=$(( deposit_balance_cents + amount_cents ))
      write_revolut_row "Intereses" "Depósito" "$day" 23 59 0 "Pago de intereses" "$amount_cents" "$deposit_balance_cents"
    fi
    show_progress $(( (REVOLUT_DAYS - day_offset + 1) * 100 / (REVOLUT_DAYS + 1) ))
  done
}

# ---------------------------------------------------------------------------------------------------
# Ruralvía (XLSX)
#
# An XLSX file is a ZIP archive of XML files. The archive is written by hand, with the files stored
# without compression, so no zip tool is needed. The CRC-32 of each file is read from the trailer
# of a gzip stream, which holds it.
# ---------------------------------------------------------------------------------------------------

zip_names=()
zip_crcs=()
zip_sizes=()
zip_offsets=()
zip_position=0

write_little_endian() {
  local value=$1 byte_count=$2 byte_index byte_hex
  for (( byte_index = 0; byte_index < byte_count; byte_index++ )); do
    printf -v byte_hex '%02x' $(( (value >> (8 * byte_index)) & 255 ))
    printf '%b' "\\x$byte_hex" >&3
  done
}

byte_length() {
  local LC_ALL=C
  echo ${#1}
}

add_stored_entry() {
  local entry_name=$1 entry_content=$2 content_size crc_value name_length
  content_size=$(byte_length "$entry_content")
  name_length=$(byte_length "$entry_name")
  crc_value=$(printf '%s' "$entry_content" | gzip -n -c | tail -c 8 | head -c 4 | od -An -tu4 | tr -d ' ')

  zip_names+=("$entry_name")
  zip_crcs+=("$crc_value")
  zip_sizes+=("$content_size")
  zip_offsets+=("$zip_position")

  write_little_endian 0x04034b50 4
  write_little_endian 20 2
  write_little_endian 0 2
  write_little_endian 0 2
  write_little_endian 0 2
  write_little_endian 33 2
  write_little_endian "$crc_value" 4
  write_little_endian "$content_size" 4
  write_little_endian "$content_size" 4
  write_little_endian "$name_length" 2
  write_little_endian 0 2
  printf '%s%s' "$entry_name" "$entry_content" >&3
  zip_position=$(( zip_position + 30 + name_length + content_size ))
}

write_central_directory() {
  local directory_start=$zip_position entry_index name_length
  for (( entry_index = 0; entry_index < ${#zip_names[@]}; entry_index++ )); do
    name_length=$(byte_length "${zip_names[entry_index]}")
    write_little_endian 0x02014b50 4
    write_little_endian 20 2
    write_little_endian 20 2
    write_little_endian 0 2
    write_little_endian 0 2
    write_little_endian 0 2
    write_little_endian 33 2
    write_little_endian "${zip_crcs[entry_index]}" 4
    write_little_endian "${zip_sizes[entry_index]}" 4
    write_little_endian "${zip_sizes[entry_index]}" 4
    write_little_endian "$name_length" 2
    write_little_endian 0 2
    write_little_endian 0 2
    write_little_endian 0 2
    write_little_endian 0 2
    write_little_endian 0 4
    write_little_endian "${zip_offsets[entry_index]}" 4
    printf '%s' "${zip_names[entry_index]}" >&3
    zip_position=$(( zip_position + 46 + name_length ))
  done

  write_little_endian 0x06054b50 4
  write_little_endian 0 2
  write_little_endian 0 2
  write_little_endian "${#zip_names[@]}" 2
  write_little_endian "${#zip_names[@]}" 2
  write_little_endian $(( zip_position - directory_start )) 4
  write_little_endian "$directory_start" 4
  write_little_endian 0 2
}

declare -A shared_string_indexes=()
shared_strings=()
shared_string_references=0
string_index=0

register_shared_string() {
  shared_string_references=$(( shared_string_references + 1 ))
  if [[ -z "${shared_string_indexes[$1]+present}" ]]; then
    shared_string_indexes[$1]=${#shared_strings[@]}
    shared_strings+=("$1")
  fi
  string_index=${shared_string_indexes[$1]}
}

row_cells=""
sheet_rows=""

append_string_cell() {
  register_shared_string "$2"
  row_cells+="<c r=\"$1\" t=\"s\"><v>$string_index</v></c>"
}

append_number_cell() {
  row_cells+="<c r=\"$1\"><v>$2</v></c>"
}

append_date_cell() {
  row_cells+="<c r=\"$1\" s=\"1\"><v>$2</v></c>"
}

finish_row() {
  sheet_rows+="<row r=\"$1\">$row_cells</row>"
  row_cells=""
}

generate_ruralvia() {
  local end_serial day_offset day_of_month template description minimum_cents maximum_cents sign amount_cents
  local balance_cents=$STARTING_BALANCE_CENTS transactions_today transaction_index
  local -a serials=() descriptions=() amounts=() balances=()
  end_serial=$(( $(date -u -d "$(date -u +%F)" +%s) / 86400 + EXCEL_EPOCH_OFFSET_DAYS ))

  for (( day_offset = RURALVIA_DAYS; day_offset >= 0; day_offset-- )); do
    day_of_month=$(date -u -d "$(date -u +%F) -$day_offset days" +%d)
    if [[ "$day_of_month" == "$RURALVIA_SALARY_DAY_OF_MONTH" ]]; then
      pick_random 140000 170000; amount_cents=$random_value
      balance_cents=$(( balance_cents + amount_cents ))
      serials+=($(( end_serial - day_offset ))); descriptions+=("$RURALVIA_SALARY_DESCRIPTION")
      amounts+=("$amount_cents"); balances+=("$balance_cents")
    fi

    transactions_for_today
    for (( transaction_index = 0; transaction_index < transactions_today; transaction_index++ )); do
      template=${RURALVIA_TEMPLATES[RANDOM % ${#RURALVIA_TEMPLATES[@]}]}
      IFS='|' read -r description minimum_cents maximum_cents sign <<< "$template"
      pick_random "$minimum_cents" "$maximum_cents"; amount_cents=$random_value
      if [[ "$sign" == "-" ]]; then
        amount_cents=$(( -amount_cents ))
        # An expense the balance cannot cover becomes an income, so no movement is lost.
        if (( balance_cents + amount_cents < 0 )); then
          IFS='|' read -r description minimum_cents maximum_cents sign <<< "$RURALVIA_FALLBACK_INCOME"
          pick_random "$minimum_cents" "$maximum_cents"; amount_cents=$random_value
        fi
      fi
      balance_cents=$(( balance_cents + amount_cents ))
      serials+=($(( end_serial - day_offset ))); descriptions+=("$description")
      amounts+=("$amount_cents"); balances+=("$balance_cents")
    done
    show_progress $(( (RURALVIA_DAYS - day_offset + 1) * 50 / (RURALVIA_DAYS + 1) ))
  done

  append_string_cell A1 "Nombre"; append_string_cell B1 "$FAKE_HOLDER"; finish_row 1
  append_string_cell A2 "IBAN"; append_string_cell B2 "$FAKE_IBAN"; finish_row 2
  append_string_cell A4 "Fecha de la operación"; append_string_cell B4 "Fecha valor"
  append_string_cell C4 "Tipo movimiento"; append_string_cell D4 "Importe"
  append_string_cell E4 "Saldo"; append_string_cell F4 "Nro. Apunte"; finish_row 4

  # The statement lists the newest movement first.
  local row_number=5 movement_index
  for (( movement_index = ${#serials[@]} - 1; movement_index >= 0; movement_index-- )); do
    append_date_cell "A$row_number" "${serials[movement_index]}"
    append_date_cell "B$row_number" "${serials[movement_index]}"
    append_string_cell "C$row_number" "${descriptions[movement_index]}"
    append_number_cell "D$row_number" "$(format_cents "${amounts[movement_index]}")"
    append_number_cell "E$row_number" "$(format_cents "${balances[movement_index]}")"
    append_number_cell "F$row_number" "$(( 1000 + movement_index ))"
    finish_row "$row_number"
    row_number=$(( row_number + 1 ))
    show_progress $(( 50 + (row_number - 4) * 50 / ${#serials[@]} ))
  done

  write_workbook_archive
}

write_workbook_archive() {
  local xml_header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  local main_namespace='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
  local relationships_namespace='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  local package_relationships='http://schemas.openxmlformats.org/package/2006/relationships'
  local shared_strings_xml="" shared_string

  for shared_string in "${shared_strings[@]}"; do
    shared_strings_xml+="<si><t>$shared_string</t></si>"
  done

  add_stored_entry "[Content_Types].xml" "$xml_header<Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\"><Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/><Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/><Override PartName=\"/xl/worksheets/sheet1.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/><Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/><Override PartName=\"/xl/sharedStrings.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml\"/></Types>"
  add_stored_entry "_rels/.rels" "$xml_header<Relationships xmlns=\"$package_relationships\"><Relationship Id=\"rId1\" Type=\"$relationships_namespace/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>"
  add_stored_entry "xl/workbook.xml" "$xml_header<workbook $main_namespace xmlns:r=\"$relationships_namespace\"><sheets><sheet name=\"movimientos\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>"
  add_stored_entry "xl/_rels/workbook.xml.rels" "$xml_header<Relationships xmlns=\"$package_relationships\"><Relationship Id=\"rId1\" Type=\"$relationships_namespace/worksheet\" Target=\"worksheets/sheet1.xml\"/><Relationship Id=\"rId2\" Type=\"$relationships_namespace/styles\" Target=\"styles.xml\"/><Relationship Id=\"rId3\" Type=\"$relationships_namespace/sharedStrings\" Target=\"sharedStrings.xml\"/></Relationships>"
  add_stored_entry "xl/styles.xml" "$xml_header<styleSheet $main_namespace><fonts count=\"1\"><font><sz val=\"11\"/><name val=\"Calibri\"/></font></fonts><fills count=\"2\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill></fills><borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs><cellXfs count=\"2\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/><xf numFmtId=\"14\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\"/></cellXfs><cellStyles count=\"1\"><cellStyle name=\"Normal\" xfId=\"0\" builtinId=\"0\"/></cellStyles></styleSheet>"
  add_stored_entry "xl/sharedStrings.xml" "$xml_header<sst $main_namespace count=\"$shared_string_references\" uniqueCount=\"${#shared_strings[@]}\">$shared_strings_xml</sst>"
  add_stored_entry "xl/worksheets/sheet1.xml" "$xml_header<worksheet $main_namespace><sheetData>$sheet_rows</sheetData></worksheet>"
  write_central_directory
}

# ---------------------------------------------------------------------------------------------------

bank=""
seed=""
custom_name=""

while (( $# > 0 )); do
  case "$1" in
    -h|--help) show_help; exit 0 ;;
    -b|--bank) (( $# >= 2 )) || fail "$1 needs a value"; bank=$2; shift 2 ;;
    -s|--seed) (( $# >= 2 )) || fail "$1 needs a value"; seed=$2; shift 2 ;;
    -*) fail "unknown option: $1" ;;
    *) [[ -z "$custom_name" ]] || fail "only one file name is accepted"; custom_name=$1; shift ;;
  esac
done

case "$bank" in
  ruralvia) extension="xlsx" ;;
  revolut) extension="csv" ;;
  "") fail "--bank is required" ;;
  *) fail "unknown bank: $bank (use ruralvia or revolut)" ;;
esac

if [[ -n "$seed" ]]; then
  [[ "$seed" =~ ^[0-9]+$ ]] || fail "the seed must be a non-negative whole number"
else
  seed=$(( RANDOM * 32768 + RANDOM ))
fi
RANDOM=$seed

[[ "$custom_name" != */* && "$custom_name" != *\* ]] || fail "the file name cannot contain a path: the file goes to $DATA_DIRECTORY"
mkdir -p "$DATA_DIRECTORY"
output_path=""
resolve_output_path

# The statement is built outside the data folder and moved in at the end without replacing anything,
# so a failed run leaves nothing behind there and removes nothing from it.
temp_path="$(mktemp "${TMPDIR:-/tmp}/statement.XXXXXX")"
trap 'rm -f "$temp_path"' EXIT

if [[ "$bank" == "revolut" ]]; then
  generate_revolut > "$temp_path"
else
  exec 3> "$temp_path"
  generate_ruralvia
  exec 3>&-
fi
finish_progress

mv -n "$temp_path" "$output_path"
[[ ! -e "$temp_path" ]] || fail "$output_path already exists; nothing was written"

echo "Generated $output_path"
echo "Seed: $seed (repeat it with: ./generate-statement.sh --bank $bank --seed $seed)"
