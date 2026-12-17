# GLOBAL VARIABLES

# FIELDS ARE ID AND QUANTITY IN STOCK
# RECORDS ORDERED BY ID ASCENDING
stockRecords = [["APK03", 17], ["BEM02", 5], ["BUR12", 12], ["DAK07", 9], ["FUL05", 4], ["MER11", 9], ["PBM04", 15], ["RIQ01", 8], ["SEP06", 10], ["STU02", 19], ["UAI08", 2], ["VAR06", 4], ["VET03", 8], ["WAS06", 4], ["WEY12", 7], ["XIW07", 7], ["YOR02", 4], ["ZEE11", 18]]

newProductID = ""
enteredStockQuantity = ""
newStockQuantity = -1
completed = False
index = 0

# MAIN PROGRAM

# input the new product ID to insert
newProductID = input("Enter a product ID to add: ")

# keep asking until a positive whole number is entered
while newStockQuantity == -1:
    enteredStockQuantity = input("Enter stock quantity as a positive integer: ")
    if enteredStockQuantity.isdigit() == True and int(enteredStockQuantity) > 0:
        newStockQuantity = int(enteredStockQuantity)
    else:
        print("invalid stock quantity...please try again")

# insert before the first record with a larger ID
while completed == False and index < len(stockRecords):
    if stockRecords[index][0] > newProductID:
        stockRecords.insert(index, [newProductID, newStockQuantity])
        completed = True
    index = index + 1

# no larger ID: the new record goes on the end
if completed == False:
    stockRecords.append([newProductID, newStockQuantity])

# output the updated list of records
print(stockRecords)
